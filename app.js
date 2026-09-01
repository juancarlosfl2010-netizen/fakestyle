// ═══════════════════════════════════════════════════════════════
// FakeStyle | app.js — v4 AUDITADO + ENVÍOS + MODAL MEJORADO
// NUEVAS FUNCIONALIDADES v4:
//   - Sistema de envíos por departamento/municipio (SHIPPING_CONFIG)
//   - Selects dinámicos dept → municipio en formulario de pedido
//   - Cálculo automático de envío mostrado en precio + carrito
//   - Modal de confirmación: botón "Volver al catálogo" + "Rastrear pedido"
//   - Botón Copiar con toast visual + Clipboard API con fallback
//   - Redirección al catálogo tras confirmar pedido
//   - ?rastrear=ID en URL auto-busca el pedido
// BUGS CORREGIDOS v4:
//   - Municipios duplicados en Chalatenango y Cuscatlán eliminados
//   - updatePriceDisplay: guard para basePrice=0 no inicializado
//   - placeOrder: lectura segura de color chip (hidden input always)
//   - _getSelectedColor: helper para leer color desde chips o input
//   - shipPart: muestra "GRATIS" cuando costo=0 y municipio seleccionado
//   - Redirect: usa window.location.origin para URL absoluta segura
//   - shippingCost y shippingZone guardados en payload al backend
// ═══════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════
// SISTEMA DE ENVÍOS — FakeStyle
// Centro de despacho: La Palma, Chalatenango, El Salvador
// Modificar costos aquí para actualizar todo el sistema.
// ═══════════════════════════════════════════════════════════════
const SHIPPING_CONFIG = {
    // Municipios con envío GRATIS (sin importar el departamento)
    freeShippingMunicipalities: ['la palma', 'san ignacio', 'citalá', 'citala'],

    // Costos por departamento (zona + costo en USD)
    departments: {
        'Chalatenango': { cost: 1.00, zone: 'Cercana', label: 'Norte SV' },
        'Santa Ana': { cost: 4.00, zone: 'Lejana', label: 'Occidente' },
        'Ahuachapán': { cost: 5.00, zone: 'Lejana', label: 'Occidente' },
        'Sonsonate': { cost: 5.00, zone: 'Lejana', label: 'Occidente' },
        'La Libertad': { cost: 3.00, zone: 'Media', label: 'Centro-Sur' },
        'San Salvador': { cost: 3.00, zone: 'Media', label: 'Centro' },
        'Cuscatlán': { cost: 2.00, zone: 'Cercana', label: 'Centro-Norte' },
        'La Paz': { cost: 4.00, zone: 'Media', label: 'Centro-Sur' },
        'Cabañas': { cost: 2.00, zone: 'Cercana', label: 'Centro-Norte' },
        'San Vicente': { cost: 3.00, zone: 'Media', label: 'Centro' },
        'Usulután': { cost: 5.00, zone: 'Lejana', label: 'Oriente' },
        'San Miguel': { cost: 5.00, zone: 'Lejana', label: 'Oriente' },
        'Morazán': { cost: 5.00, zone: 'Lejana', label: 'Oriente' },
        'La Unión': { cost: 5.00, zone: 'Lejana', label: 'Oriente' },
    },

    // Municipios por departamento
    municipalities: {
        'Chalatenango': ['La Palma', 'San Ignacio', 'Citalá', 'Chalatenango', 'Nueva Concepción', 'Tejutla', 'Agua Caliente', 'Arcatao', 'Azacualpa', 'Cancasque', 'Comalapa', 'Concepción Quezaltepeque', 'Dulce Nombre de María', 'El Carrizal', 'El Paraíso', 'La Laguna', 'La Reina', 'Las Vueltas', 'Nombre de Jesús', 'Nueva Trinidad', 'Ojos de Agua', 'Potonico', 'San Antonio de la Cruz', 'San Antonio Los Ranchos', 'San Fernando', 'San Francisco Lempa', 'San Francisco Morazán', 'San Isidro Labrador', 'San José Cancasque', 'San José Las Flores', 'San Luis del Carmen', 'San Miguel de Mercedes', 'San Rafael', 'Santa Rita'],
        'Santa Ana': ['Santa Ana', 'Chalchuapa', 'Coatepeque', 'El Congo', 'El Porvenir', 'Masahuat', 'Metapán', 'San Antonio Pajonal', 'San Sebastián Salitrillo', 'Santa Rosa Guachipilín', 'Santiago de la Frontera', 'Texistepeque'],
        'Ahuachapán': ['Ahuachapán', 'Apaneca', 'Atiquizaya', 'Concepción de Ataco', 'El Refugio', 'Guaymango', 'Jujutla', 'San Francisco Menéndez', 'San Lorenzo', 'San Pedro Puxtla', 'Tacuba', 'Turín'],
        'Sonsonate': ['Sonsonate', 'Acajutla', 'Armenia', 'Caluco', 'Cuisnahuat', 'Izalco', 'Juayúa', 'Nahuizalco', 'Nahulingo', 'Salcoatitán', 'San Antonio del Monte', 'San Julián', 'Santa Catarina Masahuat', 'Santa Isabel Ishuatán', 'Santo Domingo de Guzmán', 'Sonzacate'],
        'La Libertad': ['Santa Tecla', 'Antiguo Cuscatlán', 'Ciudad Arce', 'Colón', 'Comasagua', 'Huizúcar', 'Jayaque', 'Jicalapa', 'La Libertad', 'Nuevo Cuscatlán', 'Quezaltepeque', 'Sacacoyo', 'San José Villanueva', 'San Juan Opico', 'San Matías', 'San Pablo Tacachico', 'Talnique', 'Tamanique', 'Teotepeque', 'Tepecoyo', 'Zaragoza'],
        'San Salvador': ['San Salvador', 'Aguilares', 'Apopa', 'Ayutuxtepeque', 'Cuscatancingo', 'Delgado', 'El Paisnal', 'Guazapa', 'Ilopango', 'Mejicanos', 'Nejapa', 'Panchimalco', 'Rosario de Mora', 'San Marcos', 'San Martín', 'Santiago Texacuangos', 'Santo Tomás', 'Soyapango', 'Tonacatepeque'],
        'Cuscatlán': ['Cojutepeque', 'Suchitoto', 'San Pedro Perulapán', 'San José Guayabal', 'El Carmen', 'Monte San Juan', 'Oratorio de Concepción', 'San Bartolomé Perulapía', 'San Cristóbal', 'San Ramón', 'Santa Cruz Analquito', 'Santa Cruz Michapa', 'Tenancingo'],
        'La Paz': ['Zacatecoluca', 'Cuyultitán', 'El Rosario', 'Jerusalén', 'Mercedes La Ceiba', 'Olocuilta', 'Paraíso de Osorio', 'San Antonio Masahuat', 'San Emigdio', 'San Francisco Chinameca', 'San Juan Nonualco', 'San Juan Talpa', 'San Juan Tepezontes', 'San Luis La Herradura', 'San Luis Talpa', 'San Miguel Tepezontes', 'San Pedro Masahuat', 'San Pedro Nonualco', 'San Rafael Obrajuelo', 'Santa María Ostuma', 'Santiago Nonualco', 'Tapalhuaca'],
        'Cabañas': ['Sensuntepeque', 'Cinquera', 'Dolores', 'Guacotecti', 'Ilobasco', 'Jutiapa', 'San Isidro', 'San Lorenzo', 'Victoria'],
        'San Vicente': ['San Vicente', 'Apastepeque', 'Guadalupe', 'San Cayetano Istepeque', 'San Esteban Catarina', 'San Ildefonso', 'San Lorenzo', 'San Sebastián', 'Santa Clara', 'Santo Domingo', 'Tepetitán', 'Verapaz'],
        'Usulután': ['Usulután', 'Alegría', 'Berlín', 'California', 'Concepción Batres', 'El Triunfo', 'Ereguayquín', 'Estanzuelas', 'Jiquilisco', 'Jucuapa', 'Jucuarán', 'Mercedes Umaña', 'Nueva Granada', 'Ozatlán', 'Puerto El Triunfo', 'San Agustín', 'San Buenaventura', 'San Dionisio', 'San Francisco Javier', 'Santa Elena', 'Santa María', 'Santiago de María', 'Tecapán'],
        'San Miguel': ['San Miguel', 'Carolina', 'Chapeltique', 'Chinameca', 'Chirilagua', 'Ciudad Barrios', 'Comacarán', 'El Tránsito', 'Lolotique', 'Moncagua', 'Nueva Guadalupe', 'Nuevo Edén de San Juan', 'Quelepa', 'San Antonio', 'San Gerardo', 'San Jorge', 'San Luis de la Reina', 'San Rafael Oriente', 'Sesori', 'Uluazapa'],
        'Morazán': ['San Francisco Gotera', 'Arambala', 'Cacaopera', 'Corinto', 'Delicias de Concepción', 'El Divisadero', 'El Rosario', 'Gualococti', 'Guatajiagua', 'Joateca', 'Jocoaitique', 'Jocoro', 'Lolotiquillo', 'Meanguera', 'Osicala', 'Perquín', 'San Carlos', 'San Fernando', 'San Isidro', 'San Simón', 'Sensembra', 'Sociedad', 'Torola', 'Yamabal', 'Yoloaiquín'],
        'La Unión': ['La Unión', 'Anamorós', 'Bolívar', 'Concepción de Oriente', 'Conchagua', 'El Carmen', 'El Sauce', 'Intipucá', 'Lislique', 'Meanguera del Golfo', 'Nueva Esparta', 'Pasaquina', 'Polorós', 'San Alejo', 'San José', 'Santa Rosa de Lima', 'Yayantique', 'Yucuaiquín'],
    }
};

// ── Calcular costo de envío ──────────────────────────────────────
const ShippingCalc = {
    /**
     * Retorna { cost, isFree, zone, dept }
     * @param {string} municipality  - nombre del municipio seleccionado
     * @param {string} department    - nombre del departamento seleccionado
     */
    calculate(municipality, department) {
        const muni = (municipality || '').trim().toLowerCase();
        const dept = (department || '').trim();

        // Municipios con envío gratis
        const isFree = SHIPPING_CONFIG.freeShippingMunicipalities.some(
            f => muni === f || muni.includes(f)
        );
        if (isFree) return { cost: 0, isFree: true, zone: 'Gratis', dept };

        // Costo por departamento
        const config = SHIPPING_CONFIG.departments[dept];
        if (!config) return { cost: 3.00, isFree: false, zone: 'Media', dept };

        return { cost: config.cost, isFree: false, zone: config.zone, dept };
    },

    /** Genera el HTML del desglose de costos para el checkout */
    breakdownHtml(subtotal, shippingCost, discountSaved = 0, discountCode = null, discountPct = 0) {
        const afterDiscount = subtotal - discountSaved;
        const grandTotal = afterDiscount + shippingCost;

        const discHtml = discountSaved > 0 ? `
            <div style="display:flex;justify-content:space-between;color:#00CC66;font-size:0.88rem;padding:0.25rem 0;">
                <span><i class="ph ph-tag"></i> ${discountCode} (-${discountPct}%)</span>
                <span>-$${discountSaved.toFixed(2)}</span>
            </div>` : '';

        const shipColor = shippingCost === 0 ? '#00CC66' : '#fff';
        const shipLabel = shippingCost === 0
            ? '<span style="background:rgba(0,204,102,0.15);color:#00CC66;font-size:0.72rem;padding:0.15rem 0.5rem;border-radius:4px;font-weight:900;margin-left:0.4rem;">GRATIS</span>'
            : '';

        return `
            <div style="display:flex;justify-content:space-between;color:var(--text-secondary);font-size:0.88rem;padding:0.25rem 0;">
                <span>Subtotal productos</span>
                <span>$${subtotal.toFixed(2)}</span>
            </div>
            ${discHtml}
            <div style="display:flex;justify-content:space-between;color:${shipColor};font-size:0.88rem;padding:0.25rem 0;align-items:center;">
                <span><i class="ph ph-truck"></i> Costo de envío${shipLabel}</span>
                <span>${shippingCost === 0 ? '<span style="color:#00CC66;">$0.00</span>' : '$' + shippingCost.toFixed(2)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;font-family:var(--font-heading);font-weight:900;font-size:1.15rem;border-top:1px solid var(--border-color);margin-top:0.4rem;padding-top:0.6rem;">
                <span>TOTAL CONTRA ENTREGA</span>
                <span style="color:var(--accent-color);">$${grandTotal.toFixed(2)}</span>
            </div>`;
    },

    /** Lista de departamentos como options HTML */
    deptOptionsHtml() {
        return '<option value="">— Selecciona departamento —</option>' +
            Object.keys(SHIPPING_CONFIG.departments).sort().map(d => {
                const c = SHIPPING_CONFIG.departments[d];
                return `<option value="${d}">${d} — $${c.cost.toFixed(2)}</option>`;
            }).join('');
    },

    /** Lista de municipios dado un departamento */
    muniOptionsHtml(dept) {
        const list = SHIPPING_CONFIG.municipalities[dept] || [];
        return '<option value="">— Selecciona municipio —</option>' +
            list.map(m => `<option value="${m}">${m}</option>`).join('');
    }
};
window.ShippingCalc = ShippingCalc;
// ── FIX SEGURIDAD: Helper sanitizacion XSS para todos los innerHTML ──────
const esc = str => String(str ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#x27;');
window.esc = esc;

// ── SISTEMA DE MODALES (reemplaza alert/confirm nativos) ────────
const FSModal = {
    _el: null,
    _init() {
        if (document.getElementById('fs-modal-overlay')) {
            this._el = {
                overlay: document.getElementById('fs-modal-overlay'),
                box: document.getElementById('fs-modal-box'),
                icon: document.getElementById('fs-modal-icon'),
                title: document.getElementById('fs-modal-title'),
                msg: document.getElementById('fs-modal-msg'),
                actions: document.getElementById('fs-modal-actions'),
            };
            return;
        }
        const wrap = document.createElement('div');
        wrap.innerHTML = `<div id="fs-modal-overlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.88);z-index:9999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(8px);padding:1rem;opacity:0;transition:opacity 0.25s;pointer-events:none;"><div id="fs-modal-box" style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:16px;padding:2.5rem 2rem;max-width:420px;width:100%;text-align:center;transform:scale(0.94);transition:transform 0.25s;box-shadow:0 30px 60px rgba(0,0,0,0.8);"><div id="fs-modal-icon" style="font-size:3.2rem;margin-bottom:1rem;line-height:1;"></div><h3 id="fs-modal-title" style="font-family:'Outfit',sans-serif;text-transform:uppercase;font-size:1.3rem;margin-bottom:0.6rem;color:var(--text-color);letter-spacing:0.5px;"></h3><p id="fs-modal-msg" style="color:var(--text-secondary);font-size:0.95rem;line-height:1.6;margin-bottom:2rem;white-space:pre-line;"></p><div id="fs-modal-actions" style="display:flex;gap:0.8rem;justify-content:center;flex-wrap:wrap;"></div></div></div>`;
        document.body.appendChild(wrap.firstElementChild);
        this._el = {
            overlay: document.getElementById('fs-modal-overlay'),
            box: document.getElementById('fs-modal-box'),
            icon: document.getElementById('fs-modal-icon'),
            title: document.getElementById('fs-modal-title'),
            msg: document.getElementById('fs-modal-msg'),
            actions: document.getElementById('fs-modal-actions'),
        };
    },
    _hideTimerId: null,   // tracks pending pointer-events:none timer from _hide()
    _show() {
        this._init();
        // Cancel any pending _hide() timer — prevents race condition where
        // a previous _hide() timer fires after _show() and kills pointer-events
        if (this._hideTimerId !== null) {
            clearTimeout(this._hideTimerId);
            this._hideTimerId = null;
        }
        this._el.overlay.style.pointerEvents = 'auto';
        requestAnimationFrame(() => {
            this._el.overlay.style.opacity = '1';
            this._el.box.style.transform = 'scale(1)';
        });
    },
    _hide() {
        if (!this._el) return;
        this._el.overlay.style.opacity = '0';
        this._el.box.style.transform = 'scale(0.94)';
        // Store timer ID so _show() can cancel it if called before it fires
        this._hideTimerId = setTimeout(() => {
            this._hideTimerId = null;
            if (this._el) this._el.overlay.style.pointerEvents = 'none';
        }, 260);
    },
    _btnStyle(bg, color) {
        return `style="background:${bg};color:${color};border:none;padding:0.75rem 2rem;border-radius:8px;font-family:'Outfit',sans-serif;font-weight:700;font-size:0.9rem;text-transform:uppercase;cursor:pointer;letter-spacing:0.5px;transition:filter 0.2s;" onmouseover="this.style.filter='brightness(1.2)'" onmouseout="this.style.filter='brightness(1)'"`;
    },
    alert(title, msg, type = 'info', onAccept = null) {
        this._init();
        const icons = { success: '✅', error: '❌', warning: 'âš ️', info: 'ℹ️' };
        this._el.icon.innerHTML = icons[type] || icons.info;
        this._el.title.innerText = title;
        this._el.msg.innerText = msg;
        this._el.actions.innerHTML = `<button id="fsm-accept" ${this._btnStyle('#FF0000', '#fff')}>Aceptar</button>`;
        document.getElementById('fsm-accept').onclick = () => {
            this._hide();
            if (typeof onAccept === 'function') onAccept();
        };
        this._show();
    },
    confirm(title, msg, onConfirm, confirmLabel = 'Confirmar', confirmColor = '#FF3333') {
        this._init();
        this._el.icon.innerHTML = 'âš ️';
        this._el.title.innerText = title;
        this._el.msg.innerText = msg;
        this._el.actions.innerHTML = `
            <button id="fsm-confirm" ${this._btnStyle(confirmColor, '#fff')}>${confirmLabel}</button>
            <button onclick="FSModal._hide()" ${this._btnStyle('#222', '#aaa')}>Cancelar</button>`;
        document.getElementById('fsm-confirm').onclick = () => { this._hide(); onConfirm(); };
        this._show();
    },
    success(title, msg, onAccept = null) { this.alert(title, msg, 'success', onAccept); },
    error(title, msg) { this.alert(title, msg, 'error'); },
    warning(title, msg) { this.alert(title, msg, 'warning'); },

    // Modal especial post-pedido: muestra el código grande con botón copiar
    orderCode(orderId, onDismiss) {
        this._init();
        const id = String(orderId);
        this._el.icon.innerHTML = '🎉';
        this._el.title.innerText = '¡PEDIDO CONFIRMADO!';

        // ── Push notification banner ───────────────────────────
        const pushOk = ('Notification' in window && 'PushManager' in window);
        const pushGranted = pushOk && Notification.permission === 'granted';
        const pushDenied = pushOk && Notification.permission === 'denied';
        const pushBg = pushGranted ? 'rgba(0,204,102,0.08)' : 'rgba(255,255,255,0.04)';
        const pushBorder = pushGranted ? 'rgba(0,204,102,0.25)' : 'rgba(255,255,255,0.1)';

        const pushHtml = pushOk && !pushDenied ? (
            '<div id="fsm-push-banner" style="' +
            'margin:1.1rem 0 0;padding:0.8rem 0.9rem;' +
            'background:' + pushBg + ';border:1px solid ' + pushBorder + ';' +
            'border-radius:10px;display:flex;align-items:center;gap:0.7rem;">' +
            '<div style="font-size:1.3rem;flex-shrink:0;">' + (pushGranted ? '🔔' : '🔕') + '</div>' +
            '<div style="flex:1;text-align:left;">' +
            '<div style="font-size:0.8rem;font-weight:700;color:' + (pushGranted ? '#00CC66' : 'var(--text-secondary)') + ';margin-bottom:0.15rem;">' +
            (pushGranted ? '¡Notificaciones activas! ✔' : 'Activa alertas de drops') +
            '</div>' +
            '<div style="font-size:0.73rem;color:var(--text-secondary);line-height:1.4;">' +
            (pushGranted
                ? 'Te avisamos de nuevos drops, restocks y descuentos.'
                : 'Entérate primero cuando haya nuevos drops y descuentos.') +
            '</div>' +
            '</div>' +
            (!pushGranted ?
                '<button id="fsm-push-btn" style="' +
                'flex-shrink:0;background:var(--accent-color,#FF0000);color:var(--text-color);border:none;' +
                'border-radius:8px;padding:0.5rem 0.85rem;font-family:Outfit,sans-serif;' +
                'font-weight:700;font-size:0.75rem;text-transform:uppercase;cursor:pointer;' +
                'letter-spacing:0.5px;transition:all 0.2s;white-space:nowrap;">' +
                '<i class="ph ph-bell-ringing"></i> Activar' +
                '</button>' : '') +
            '</div>'
        ) : '';

        this._el.msg.innerHTML =
            '<span style="color:var(--text-secondary);font-size:0.85rem;">Anota este número para rastrear tu pedido</span>' +
            '<div id="fsm-code-box" style="margin:1.2rem 0;padding:1rem 1.5rem;background:var(--bg-secondary);border:2px dashed var(--surface-hover);border-radius:12px;display:flex;align-items:center;justify-content:center;gap:1rem;">' +
            '<span id="fsm-order-num" style="font-family:Outfit,sans-serif;font-size:2.4rem;font-weight:900;letter-spacing:4px;color:var(--text-color);user-select:all;">#' + id + '</span>' +
            '<button id="fsm-copy-btn" style="background:var(--border-subtle);border:1px solid var(--surface-hover);color:var(--text-secondary);padding:0.5rem 0.8rem;border-radius:8px;cursor:pointer;font-size:0.8rem;display:flex;align-items:center;gap:0.3rem;transition:all 0.2s;" title="Copiar código">' +
            '<i class="ph ph-copy"></i> Copiar' +
            '</button>' +
            '</div>' +
            '<span style="color:var(--text-secondary);font-size:0.82rem;">Puedes buscar tu pedido desde la sección<br><strong style="color:var(--text-secondary);">¿Tienes un pedido?</strong> en la tienda.</span>' +
            pushHtml;

        this._el.actions.innerHTML =
            '<div id="fsm-action-area" style="display:flex;flex-direction:column;gap:0.7rem;width:100%;">' +
            '<button id="fsm-confirm-btn" style="' +
            'background:var(--accent-color,#FF0000);color:var(--text-color);border:none;' +
            'padding:0.9rem 2rem;border-radius:10px;' +
            'font-family:\'Outfit\',sans-serif;font-weight:900;font-size:0.95rem;' +
            'text-transform:uppercase;letter-spacing:1px;cursor:pointer;width:100%;' +
            'display:flex;align-items:center;justify-content:center;gap:0.6rem;' +
            'transition:all 0.25s ease;">' +
            '<i class="ph ph-storefront"></i> Volver al catálogo' +
            '</button>' +
            '<button id="fsm-tracker-btn" style="' +
            'background:transparent;color:var(--text-secondary);border:1px solid var(--border-color);' +
            'padding:0.75rem 2rem;border-radius:10px;' +
            'font-family:\'Outfit\',sans-serif;font-weight:600;font-size:0.88rem;' +
            'text-transform:uppercase;letter-spacing:1px;cursor:pointer;width:100%;' +
            'display:flex;align-items:center;justify-content:center;gap:0.6rem;' +
            'transition:all 0.25s ease;">' +
            '<i class="ph ph-magnifying-glass"></i> Rastrear mi pedido' +
            '</button>' +
            '</div>';

        FSModal._pendingDismiss = onDismiss;

        // ── Wire up all buttons via addEventListener (NOT inline onclick) ──
        // setTimeout(0) guarantees DOM paint + pointer-events are active before binding
        setTimeout(() => {
            // Copy button
            const copyBtn = document.getElementById('fsm-copy-btn');
            if (copyBtn) {
                copyBtn.addEventListener('click', () => FSModal._copyOrderCode(id));
            }

            // Push subscribe button
            const pushBtn = document.getElementById('fsm-push-btn');
            if (pushBtn) {
                pushBtn.addEventListener('mouseover', () => { pushBtn.style.filter = 'brightness(1.2)'; });
                pushBtn.addEventListener('mouseout', () => { pushBtn.style.filter = ''; });
                pushBtn.addEventListener('click', () => FSModal._handlePushSubscribe());
            }

            // Confirm / back to catalogue button
            const confirmBtn = document.getElementById('fsm-confirm-btn');
            if (confirmBtn) {
                confirmBtn.addEventListener('mouseover', () => { confirmBtn.style.filter = 'brightness(1.15)'; });
                confirmBtn.addEventListener('mouseout', () => { confirmBtn.style.filter = ''; });
                confirmBtn.addEventListener('click', () => FSModal._confirmOrderCopied(id));
            }

            // Tracker button
            const trackerBtn = document.getElementById('fsm-tracker-btn');
            if (trackerBtn) {
                trackerBtn.addEventListener('mouseover', () => { trackerBtn.style.borderColor = 'var(--border-color)'; trackerBtn.style.color = 'var(--text-color)'; });
                trackerBtn.addEventListener('mouseout', () => { trackerBtn.style.borderColor = 'var(--border-subtle)'; trackerBtn.style.color = 'var(--text-secondary)'; });
                trackerBtn.addEventListener('click', () => FSModal._goToTracker(id));
            }
        });

        this._show();
    },

    // ── Push subscribe handler ──────────────────────────────────
    async _handlePushSubscribe() {
        const btn = document.getElementById('fsm-push-btn');
        if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ph ph-circle-notch"></i> Activando...'; btn.style.opacity = '0.65'; }
        try {
            const result = await window.FakePush?.subscribe();
            if (result?.success) {
                const banner = document.getElementById('fsm-push-banner');
                if (banner) {
                    banner.style.background = 'rgba(0,204,102,0.08)';
                    banner.style.borderColor = 'rgba(0,204,102,0.25)';
                    banner.innerHTML =
                        '<div style="font-size:1.3rem;flex-shrink:0;">🔔</div>' +
                        '<div style="flex:1;text-align:left;">' +
                        '<div style="font-size:0.8rem;font-weight:700;color:#00CC66;margin-bottom:0.15rem;">¡Notificaciones activadas! ✔</div>' +
                        '<div style="font-size:0.73rem;color:var(--text-secondary);">Te avisamos de nuevos drops, restocks y descuentos.</div>' +
                        '</div>';
                }
            } else {
                if (btn) { btn.disabled = false; btn.innerHTML = '<i class="ph ph-bell-ringing"></i> Activar'; btn.style.opacity = '1'; }
                if (result?.reason === 'denied') {
                    const banner = document.getElementById('fsm-push-banner');
                    if (banner) banner.style.display = 'none';
                }
            }
        } catch (e) {
            if (btn) { btn.disabled = false; btn.innerHTML = '<i class="ph ph-bell-ringing"></i> Activar'; btn.style.opacity = '1'; }
        }
    },

    // ── Copy order code to clipboard ────────────────────────────
    _copyOrderCode(orderId) {
        const text = String(orderId);
        const doCopy = () => {
            if (navigator.clipboard && window.isSecureContext) {
                return navigator.clipboard.writeText(text);
            }
            // Fallback execCommand
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0;';
            document.body.appendChild(ta);
            ta.focus(); ta.select();
            try { document.execCommand('copy'); } catch (e) { }
            document.body.removeChild(ta);
            return Promise.resolve();
        };
        doCopy().catch(() => { }).finally(() => {
            const copyBtn = document.getElementById('fsm-copy-btn');
            if (copyBtn) {
                copyBtn.innerHTML = '<i class="ph ph-check"></i> ¡Copiado!';
                copyBtn.style.color = '#00CC66';
                copyBtn.style.borderColor = '#00CC66';
                copyBtn.style.background = 'rgba(0,204,102,0.08)';
                setTimeout(() => {
                    if (document.getElementById('fsm-copy-btn')) {
                        copyBtn.innerHTML = '<i class="ph ph-copy"></i> Copiar';
                        copyBtn.style.color = '#888';
                        copyBtn.style.borderColor = '#333';
                        copyBtn.style.background = '#1a1a1a';
                    }
                }, 2500);
            }
            FSModal._showCopyToast();
        });
    },

    // ── Toast notification for copy ─────────────────────────────
    _showCopyToast() {
        const existing = document.getElementById('fsm-copy-toast');
        if (existing) existing.remove();
        const toast = document.createElement('div');
        toast.id = 'fsm-copy-toast';
        toast.innerHTML = '<i class="ph ph-clipboard-check"></i> Número de pedido copiado al portapapeles';
        toast.style.cssText = [
            'position:fixed', 'bottom:2rem', 'left:50%',
            'transform:translateX(-50%) translateY(20px)',
            'background:#00CC66', 'color:#fff',
            'padding:0.75rem 1.4rem', 'border-radius:50px',
            'font-family:Outfit,sans-serif', 'font-weight:700', 'font-size:0.85rem',
            'display:flex', 'align-items:center', 'gap:0.5rem',
            'z-index:99999', 'box-shadow:0 8px 30px rgba(0,204,102,0.35)',
            'opacity:0', 'transition:all 0.3s ease',
            'white-space:nowrap', 'pointer-events:none'
        ].join(';');
        document.body.appendChild(toast);
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                toast.style.opacity = '1';
                toast.style.transform = 'translateX(-50%) translateY(0)';
            });
        });
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(-50%) translateY(20px)';
            setTimeout(() => toast.remove(), 350);
        }, 2500);
    },

    // ── Volver al catálogo ───────────────────────────────────────
    _confirmOrderCopied(orderId) {
        const btn = document.getElementById('fsm-confirm-btn');
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="ph ph-check-circle"></i> Volviendo al catálogo...';
            btn.style.background = '#00CC66';
            btn.style.boxShadow = '0 0 0 4px rgba(0,204,102,0.25)';
        }
        setTimeout(() => {
            FSModal._hide();
            FSModal._pendingDismiss = null;
            // Use replace() + reload() to guarantee a clean catalog refresh
            // regardless of server routing (file-based or SPA).
            const basePath = window.location.pathname.replace(/\/[^\/]+$/, '/') || '/';
            const targetUrl = window.location.origin + basePath;
            window.location.replace(targetUrl);
        }, 700);
    },

    // ── Ir al rastreador ─────────────────────────────────────────
    _goToTracker(orderId) {
        FSModal._hide();
        FSModal._pendingDismiss = null;
        const id = String(orderId);
        const trackerSection = document.querySelector('#order-tracker-section, .order-tracker-label, #order-tracker, [data-tracker]');
        if (trackerSection) {
            trackerSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
            const trackerInput = document.querySelector('input[placeholder*="código de pedido"], input[placeholder*="pedido"]');
            if (trackerInput) {
                trackerInput.value = id;
                trackerInput.dispatchEvent(new Event('input', { bubbles: true }));
                setTimeout(() => {
                    const searchBtn = trackerInput.closest('form')?.querySelector('button[type="submit"]') ||
                        trackerInput.parentElement?.querySelector('button');
                    if (searchBtn) searchBtn.click();
                }, 400);
            }
        } else {
            window.location.href = '/?rastrear=' + id;
        }
    },

    // Kept for backwards-compat (called from push subscribe)
    _enableDismiss(onDismiss) {
        clearTimeout(FSModal._dismissTimer);
        const cb = onDismiss ?? FSModal._pendingDismiss;
        FSModal._pendingDismiss = cb;
    }
};
window.FSModal = FSModal;

// ── MAIN APP ────────────────────────────────────────────────────
const App = {
    data: { system: {}, products: [], categories: [], sliders: [], orders: [], discountCodes: [] },
    currentCategory: 'All',
    searchQuery: '',
    trendingIds: [],
    _activeDiscount: null,
    _sortMode: 'default',
    _currentPage: 1,
    _pageSize: 9,
    _cart: [],        // [{productId, name, img, size, color, qty, unitPrice}]
    _csrfToken: null, // FIX #2: token CSRF para pedidos — se obtiene en init()
    _scrollLockCount: 0,
    _closeCheckoutTimer: null,

    async init() {
        // ── Inicializar splash ANTES de todo ──────────────────────
        this._initSplash();
        // FIX #2: obtener token CSRF antes de cualquier POST
        await this._fetchCsrfToken();
        this._showSkeleton();
        // Show skeleton grid while data loads
        if (window.FSSkeletons) window.FSSkeletons.show(6);
        await this.fetchData();
        this.calculateTrending();
        this.buildDOM();
        this.applySystemSettings();
        this.renderSliders();
        this.renderTrending();
        this.renderFilters();
        this.renderProducts();
        this._hideSkeleton();
        this.bindEvents();
        // Load cart from localStorage
        this._cart = this._loadCart();
        this._updateCartBadge();
        this._initFAB();
        this._initBottomNavScrollObserver();
        this._initPullToRefresh();
        this._initPWAInstall();
        this._initMarquee();
        this._animateDropCounter();
        this._initCardParallax();
        this.bindOverlayToggle();
        this._startCataloguePolling();
        // ── Auto-open QuickView if ?open=productId in URL ──────────
        this._handleUrlOpenParam();
        // ── Auto-rastrear pedido si hay ?rastrear=ID en URL ────────
        this._handleRastrearParam();
        // ── Mostrar banner de notificaciones push (si aplica) ──────
        setTimeout(() => this._showPushBanner(), 25000);
        // FIX #18: monitorear conexión y mostrar banner si se pierde internet
        this._initOfflineBanner();
        // ── Ocultar splash una vez que la app está lista ──────────
        this._dismissSplash();
    },

    // FIX #18: Banner de estado offline ──────────────────────────
    _initOfflineBanner() {
        const banner = document.getElementById('fs-offline-banner');
        if (!banner) return;

        const show = () => {
            banner.style.display = 'flex';
            // Empujar el header hacia abajo para que el banner no lo tape
            const header = document.querySelector('header');
            if (header) header.style.marginTop = banner.offsetHeight + 'px';
        };
        const hide = () => {
            banner.style.display = 'none';
            const header = document.querySelector('header');
            if (header) header.style.marginTop = '';
        };

        // Estado inicial (por si ya está offline al cargar)
        if (!navigator.onLine) show();

        window.addEventListener('offline', () => {
            show();
            // Deshabilitar botones de pedido visualmente
            document.querySelectorAll('.qv-btn-add, .btn-quickview').forEach(btn => {
                btn.dataset.offlineDisabled = '1';
                btn.style.opacity = '0.35';
                btn.style.pointerEvents = 'none';
            });
        });

        window.addEventListener('online', () => {
            hide();
            // Restaurar botones
            document.querySelectorAll('[data-offline-disabled]').forEach(btn => {
                delete btn.dataset.offlineDisabled;
                btn.style.opacity = '';
                btn.style.pointerEvents = '';
            });
            // Refrescar datos silenciosamente al reconectarse
            this.fetchData().then(() => {
                this.renderProducts();
                this.renderTrending();
            });
        });
    },

    // ── Loading Screen ───────────────────────────────────────────
    _initSplash() {
        const splash = document.getElementById('fs-splash');
        if (!splash) return;
        // Leer splashBg y accentColor del sistema ANTES de que DB cargue
        // (primera visita: valores default; visitas siguientes: localStorage cache)
        const cached = (() => {
            try { return JSON.parse(localStorage.getItem('fs_splash_theme') || 'null'); } catch (e) { return null; }
        })();
        if (cached) {
            splash.style.setProperty('--fs-splash-bg', cached.bg || '#000000');
            splash.style.setProperty('--fs-splash-accent', cached.accent || '#FF0000');
        }
    },

    _dismissSplash() {
        const splash = document.getElementById('fs-splash');
        if (!splash) return;

        // Guardar colores para la próxima visita (carga instantánea)
        const theme = this.data.system?.theme || {};
        const accent = theme.accentColor || '#FF0000';
        const bg = this.data.system?.splashBg || theme.bgColor || '#000000';
        const logoUrl = this.data.system?.activeLogo || '';
        const logoLight = this.data.system?.activeLogoLight || logoUrl;
        try {
            const splashCache = { bg, accent };
            if (logoUrl) {
                splashCache.logo = logoUrl;
                splashCache.logoLight = logoLight;
            }
            localStorage.setItem('fs_splash_theme', JSON.stringify(splashCache));
        } catch (e) { }

        // Aplicar colores al splash actual
        splash.style.setProperty('--fs-splash-bg', bg);
        splash.style.setProperty('--fs-splash-accent', accent);

        // Mostrar logo correcto
        const imgEl = document.getElementById('fs-splash-logo-img');
        const txtEl = document.getElementById('fs-splash-logo-txt');
        const accentEl = document.getElementById('fs-splash-accent');
        if (accentEl) accentEl.style.color = accent;

        if (logoUrl && imgEl) {
            imgEl.src = logoUrl;
            imgEl.style.display = 'block';
            if (txtEl) txtEl.style.display = 'none';
        }

        // Mínimo 1.6s de splash para que se vea completo + fade-out suave
        const minTime = 1600;
        const started = window._fsSplashStart || Date.now();
        const elapsed = Date.now() - started;
        const delay = Math.max(0, minTime - elapsed);

        setTimeout(() => {
            splash.classList.add('fs-splash--hidden');
            // Eliminar del DOM tras la transición para no bloquear eventos
            // Fallback: si transitionend no dispara (prefers-reduced-motion, etc.)
            // forzar eliminación después de 1.5s
            const removeSplash = () => {
                if (splash.parentNode) splash.parentNode.removeChild(splash);
            };
            splash.addEventListener('transitionend', removeSplash, { once: true });
            setTimeout(removeSplash, 1500);
        }, delay);
    },

    _handleUrlOpenParam() {
        const params = new URLSearchParams(window.location.search);
        const openId = parseInt(params.get('open'));
        if (!openId) return;
        // Small delay so DOM is fully ready
        setTimeout(() => {
            const product = this.data.products.find(p => p.id == openId && p.status !== 'Inactivo');
            if (product) {
                this.openQuickView(openId);
                // Scroll to catalog section
                const catalogEl = document.getElementById('catalog');
                if (catalogEl) catalogEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            // Clean URL without reload
            const cleanUrl = window.location.pathname + window.location.hash;
            window.history.replaceState({}, '', cleanUrl);
        }, 500);
    },

    _handleRastrearParam() {
        const params = new URLSearchParams(window.location.search);
        const rastrearId = params.get('rastrear');
        if (!rastrearId) return;
        setTimeout(() => {
            const input = document.getElementById('tracker-input');
            if (input) {
                input.value = rastrearId.replace(/[^0-9]/g, '');
                const trackerSection = document.getElementById('order-tracker-section');
                if (trackerSection) trackerSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
                setTimeout(() => this.trackOrder(), 400);
            }
            // Clean URL
            const cleanUrl = window.location.pathname + window.location.hash;
            window.history.replaceState({}, '', cleanUrl);
        }, 600);
    },

    // ── Banner de suscripción push ─────────────────────────────────
    _showPushBanner() {
        // No mostrar si: no hay soporte, ya está el banner, o lo cerró esta sesión
        if (!('Notification' in window) || !('PushManager' in window)) return;
        if (document.getElementById('fs-push-banner')) return;
        if (sessionStorage.getItem('fs-push-dismissed')) return;
        // Si ya está concedido, actualizar suscripción silenciosamente
        if (Notification.permission === 'granted') {
            window.FakePush?.getSubscription().then(sub => {
                if (!sub) window.FakePush?.subscribe().catch(() => {});
            });
            return;
        }
        if (Notification.permission === 'denied') return;

        const banner = document.createElement('div');
        banner.id = 'fs-push-banner';
        banner.innerHTML = `
            <div style="display:flex;align-items:center;gap:0.9rem;max-width:480px;">
                <div style="font-size:1.6rem;flex-shrink:0;">🔔</div>
                <div style="flex:1;">
                    <div style="font-weight:700;font-size:0.85rem;color:var(--text-color);margin-bottom:0.15rem;">
                        Activa las alertas de drops
                    </div>
                    <div style="font-size:0.75rem;color:var(--text-secondary);line-height:1.4;">
                        Entérate primero cuando haya nuevos drops, restocks y descuentos exclusivos.
                    </div>
                </div>
                <div style="display:flex;gap:0.5rem;flex-shrink:0;">
                    <button id="fs-push-yes" style="
                        background:var(--accent-color,#FF0000);color:var(--text-color);border:none;
                        border-radius:8px;padding:0.5rem 1rem;
                        font-family:'Outfit',sans-serif;font-weight:700;font-size:0.8rem;
                        text-transform:uppercase;cursor:pointer;letter-spacing:0.5px;
                        transition:filter 0.2s;white-space:nowrap;
                    ">
                        <i class="ph ph-bell-ringing"></i> Activar
                    </button>
                    <button id="fs-push-no" style="
                        background:transparent;color:var(--text-secondary);border:1px solid var(--border-color);
                        border-radius:8px;padding:0.5rem 0.7rem;
                        font-size:0.8rem;cursor:pointer;transition:color 0.2s;
                        line-height:1;
                    " title="No, gracias">
                        <i class="ph ph-x"></i>
                    </button>
                </div>
            </div>`;

        Object.assign(banner.style, {
            position: 'fixed',
            bottom: '1.2rem',
            left: '50%',
            transform: 'translateX(-50%) translateY(120%)',
            zIndex: '9999',
            background: '#111',
            border: '1px solid #2a2a2a',
            borderRadius: '14px',
            padding: '1rem 1.2rem',
            boxShadow: '0 8px 32px rgba(0,0,0,0.7)',
            width: 'calc(100% - 2rem)',
            maxWidth: '520px',
            transition: 'transform 0.4s cubic-bezier(0.34,1.56,0.64,1)',
        });

        document.body.appendChild(banner);
        // Animate in
        requestAnimationFrame(() => {
            requestAnimationFrame(() => { banner.style.transform = 'translateX(-50%) translateY(0)'; });
        });

        const hideBanner = (dismissed) => {
            banner.style.transform = 'translateX(-50%) translateY(140%)';
            if (dismissed) sessionStorage.setItem('fs-push-dismissed', '1');
            setTimeout(() => banner.remove(), 500);
        };

        document.getElementById('fs-push-no').onclick = () => hideBanner(true);

        document.getElementById('fs-push-yes').onclick = async () => {
            const yesBtn = document.getElementById('fs-push-yes');
            if (yesBtn) { yesBtn.disabled = true; yesBtn.innerHTML = '<i class="ph ph-circle-notch"></i> Activando...'; }
            try {
                const result = await window.FakePush?.subscribe();
                if (result?.success) {
                    banner.innerHTML = `
                        <div style="display:flex;align-items:center;gap:0.8rem;">
                            <div style="font-size:1.5rem;">🔔</div>
                            <div>
                                <div style="font-weight:700;font-size:0.85rem;color:#00CC66;">¡Notificaciones activadas! ✔</div>
                                <div style="font-size:0.75rem;color:var(--text-secondary);">Te avisaremos cuando haya nuevos drops y descuentos.</div>
                            </div>
                        </div>`;
                    banner.style.borderColor = 'rgba(0,204,102,0.3)';
                    setTimeout(() => hideBanner(false), 3000);
                } else {
                    hideBanner(result?.reason === 'denied');
                }
            } catch (e) { hideBanner(false); }
        };
    },

    // ── Polling del catálogo: detecta cambios del admin en tiempo real ──
    _catalogueHash: null,
    _startCataloguePolling() {
        setInterval(async () => {
            try {
                // FIX #6: solo productos y categorías para el polling — mínimo payload
                const res = await fetch('api/database.php?fields=products,categories');
                const result = await res.json();
                if (!result.success) return;
                const newHash = JSON.stringify(result.data.products || []);
                if (this._catalogueHash !== null && newHash !== this._catalogueHash) {
                    // Cambios detectados — refrescar productos sin interrumpir al usuario
                    this.data = Object.assign(this.data, result.data);
                    this.calculateTrending();
                    this.renderFilters();
                    this.renderProducts();
                    this.renderTrending();
                }
                this._catalogueHash = newHash;
            } catch (e) { /* silencioso */ }
        }, 30000); // cada 30 segundos
    },

    // FIX #2: Obtener token CSRF del servidor para incluir en POSTs de pedidos
    async _fetchCsrfToken() {
        try {
            const res = await fetch('api/order.php?action=csrf_token');
            const data = await res.json();
            if (data.token) this._csrfToken = data.token;
        } catch (e) { /* silencioso — el servidor rechazará el POST sin token */ }
    },

    async fetchData() {
        const CACHE_KEY = 'fs_catalog_cache';
        try {
            // FIX #6: pedir solo los campos que el catálogo público necesita
            const res = await fetch('api/database.php?fields=system,products,categories,sliders,seasons,discountCodes');
            
            if (res.ok) {
                const result = await res.json();
                if (result.success) {
                    this.data = Object.assign(this.data, result.data);
                    // Guardar en caché para uso offline
                    try { localStorage.setItem(CACHE_KEY, JSON.stringify(result.data)); } catch (e) {}
                }
            } else {
                throw new Error('Network response not ok');
            }
        } catch (e) {
            console.warn('Error BD, intentando cargar desde caché local...', e);
            // Fallback a caché local si la red falla
            const cached = localStorage.getItem(CACHE_KEY);
            if (cached) {
                try {
                    const parsed = JSON.parse(cached);
                    this.data = Object.assign(this.data, parsed);
                    // Notificar al usuario que está viendo datos guardados
                    console.log('Datos cargados desde el caché offline.');
                } catch (err) {
                    FSModal.error('Error de conexión', 'No se pudo cargar la tienda. Verifica tu conexión.');
                }
            } else {
                FSModal.error('Error de conexión', 'No se pudo cargar la tienda. Verifica tu conexión e intenta de nuevo.');
            }
        }
        if (!Array.isArray(this.data.discountCodes)) this.data.discountCodes = [];
    },

    calculateTrending() {
        const counts = {};
        (this.data.orders || []).forEach(o => {
            if (o.productId) counts[o.productId] = (counts[o.productId] || 0) + (o.quantity || 1);
        });
        this.trendingIds = Object.keys(counts)
            .sort((a, b) => counts[b] - counts[a])
            .slice(0, 3).map(Number);
    },

    applySystemSettings() {
        if (this.data.system?.activeLogo) {
            const isLight = document.documentElement.getAttribute('data-theme') === 'light';
            const currentLogo = isLight && this.data.system.activeLogoLight ? this.data.system.activeLogoLight : this.data.system.activeLogo;
            document.querySelectorAll('.navbar-logo').forEach(el => {
                el.innerHTML = `<img src="${currentLogo}" alt="FakeStyle Logo">`;
            });
        } else {
            document.querySelectorAll('.logo-text-fallback').forEach(el => {
                el.style.display = 'inline-flex';
            });
        }
        // Apply theme from DB — CSS variables
        this.applyTheme(this.data.system?.theme || null);
    },

    // Apply theme object to document CSS variables
    applyTheme(theme) {
        const defaults = {
            bgColor: '#000000',
            bgSecondary: '#0a0a0a',
            textColor: '#FFFFFF',
            textSecondary: '#888888',
            accentColor: '#FF0000',
            accentHover: '#CC0000',
            surfaceColor: '#111111',
            surfaceHover: '#1A1A1A',
            cardBg: '#111111',
            modalBg: '#0d0d0d',
            navbarBg: 'rgba(0,0,0,0.85)',
            footerBg: '#050505',
            borderColor: '#222222',
            borderSubtle: '#1a1a1a',
            linkColor: '#FF0000',
            interactive: '#FF0000',
            // Tracker defaults
            trackerBg:        '#060606',
            trackerAccent:    '#FF0000',
            trackerBtnBg:     'rgba(255,0,0,0.10)',
            trackerBtnText:   '#dd2222',
            trackerBtnBorder: 'rgba(255,0,0,0.28)',
            trackerLabel:     '#999999',
            trackerText:      '#ffffff',
        };
        const t = Object.assign({}, defaults, theme || {});
        // Compute base theme luminosity to see if it is light or dark
        const _hexBg = (t.bgColor || '#000000').replace('#','');
        const _lum = /^[0-9A-Fa-f]{6}$/.test(_hexBg)
            ? (0.299*parseInt(_hexBg.slice(0,2),16) + 0.587*parseInt(_hexBg.slice(2,4),16) + 0.114*parseInt(_hexBg.slice(4,6),16)) / 255
            : 0;
        
        // Get user theme preference or default to base theme's mode
        const userPref = localStorage.getItem('fs_user_theme') || (_lum > 0.5 ? 'light' : 'dark');

        if (userPref === 'light' && _lum <= 0.5) {
            // Base theme is dark, but user wants light mode: override structure colors
            Object.assign(t, {
                bgColor: '#FFFFFF',
                bgSecondary: '#F5F5F5',
                textColor: '#0A0A0A',
                textSecondary: '#555555',
                surfaceColor: '#EFEFEF',
                surfaceHover: '#E5E5E5',
                cardBg: '#F8F8F8',
                modalBg: '#FFFFFF',
                navbarBg: 'rgba(255, 255, 255, 0.85)',
                footerBg: '#F0F0F0',
                borderColor: '#DDDDDD',
                borderSubtle: '#E8E8E8',
                trackerBg: '#F5F5F5',
                trackerLabel: '#777777',
                trackerText: '#0A0A0A',
            });
        } else if (userPref === 'dark' && _lum > 0.5) {
            // Base theme is light, but user wants dark mode: override structure colors
            Object.assign(t, {
                bgColor: '#000000',
                bgSecondary: '#0a0a0a',
                textColor: '#FFFFFF',
                textSecondary: '#888888',
                surfaceColor: '#111111',
                surfaceHover: '#1A1A1A',
                cardBg: '#111111',
                modalBg: '#0d0d0d',
                navbarBg: 'rgba(0, 0, 0, 0.85)',
                footerBg: '#050505',
                borderColor: '#222222',
                borderSubtle: '#1a1a1a',
                trackerBg: '#060606',
                trackerLabel: '#999999',
                trackerText: '#ffffff',
            });
        }

        // Compute accent-rgb based on accent color
        const _hex = (t.accentColor || '#FF0000').replace('#','');
        const accentRgb = /^[0-9A-Fa-f]{6}$/.test(_hex)
            ? `${parseInt(_hex.slice(0,2),16)},${parseInt(_hex.slice(2,4),16)},${parseInt(_hex.slice(4,6),16)}`
            : '255,0,0';

        // Adapt tracker button style based on new mode context
        if (userPref === 'light' && _lum <= 0.5) {
            t.trackerBtnBg = `rgba(${accentRgb}, 0.08)`;
            t.trackerBtnText = t.accentColor;
            t.trackerBtnBorder = `rgba(${accentRgb}, 0.25)`;
        } else if (userPref === 'dark' && _lum > 0.5) {
            t.trackerBtnBg = `rgba(${accentRgb}, 0.10)`;
            t.trackerBtnText = t.accentColor;
            t.trackerBtnBorder = `rgba(${accentRgb}, 0.28)`;
        }

        // Inject into <style> tag for instant application (prevents FOUC)
        const styleEl = document.getElementById('fs-theme-vars');
        if (styleEl) {
            styleEl.textContent = `:root {
  --bg-color:       ${t.bgColor};
  --bg-secondary:   ${t.bgSecondary};
  --text-color:     ${t.textColor};
  --text-secondary: ${t.textSecondary};
  --accent-color:   ${t.accentColor};
  --accent-hover:   ${t.accentHover};
  --surface-color:  ${t.surfaceColor};
  --surface-hover:  ${t.surfaceHover};
  --card-bg:        ${t.cardBg};
  --modal-bg:       ${t.modalBg};
  --navbar-bg:      ${t.navbarBg};
  --footer-bg:      ${t.footerBg};
  --border-color:   ${t.borderColor};
  --border-subtle:  ${t.borderSubtle};
  --link-color:     ${t.linkColor};
  --interactive:    ${t.interactive};
  --accent-rgb:     ${accentRgb};
  --fs-tracker-bg:         ${t.trackerBg};
  --fs-tracker-accent:     ${t.trackerAccent};
  --fs-tracker-btn-bg:     ${t.trackerBtnBg};
  --fs-tracker-btn-text:   ${t.trackerBtnText};
  --fs-tracker-btn-border: ${t.trackerBtnBorder};
  --fs-tracker-label:      ${t.trackerLabel};
  --fs-tracker-text:       ${t.trackerText};
}`;
        }
        // Also set inline on :root for compatibility
        const r = document.documentElement.style;
        r.setProperty('--bg-color', t.bgColor);
        r.setProperty('--bg-secondary', t.bgSecondary);
        r.setProperty('--text-color', t.textColor);
        r.setProperty('--text-secondary', t.textSecondary);
        r.setProperty('--accent-color', t.accentColor);
        r.setProperty('--accent-hover', t.accentHover);
        r.setProperty('--surface-color', t.surfaceColor);
        r.setProperty('--surface-hover', t.surfaceHover);
        r.setProperty('--card-bg', t.cardBg);
        r.setProperty('--modal-bg', t.modalBg);
        r.setProperty('--navbar-bg', t.navbarBg);
        r.setProperty('--footer-bg', t.footerBg);
        r.setProperty('--border-color', t.borderColor);
        r.setProperty('--border-subtle', t.borderSubtle);
        r.setProperty('--link-color', t.linkColor);
        r.setProperty('--interactive', t.interactive);
        r.setProperty('--accent-rgb', accentRgb);
        r.setProperty('--fs-tracker-bg',         t.trackerBg);
        r.setProperty('--fs-tracker-accent',     t.trackerAccent);
        r.setProperty('--fs-tracker-btn-bg',     t.trackerBtnBg);
        r.setProperty('--fs-tracker-btn-text',   t.trackerBtnText);
        r.setProperty('--fs-tracker-btn-border', t.trackerBtnBorder);
        r.setProperty('--fs-tracker-label',      t.trackerLabel);
        r.setProperty('--fs-tracker-text',       t.trackerText);
        
        // Mark current theme context on <html> element
        document.documentElement.setAttribute('data-theme', userPref);
        
        // Persist to localStorage so the inline head script can apply it on next visit
        // This eliminates FOUC for returning visitors without an API round-trip
        try {
            localStorage.setItem('fs_cached_theme', JSON.stringify(t));
        } catch(e) {}
    },

    // ── User theme toggle (Light / Dark preference from storefront) ──
    toggleUserTheme() {
        const current = document.documentElement.getAttribute('data-theme') || 'dark';
        const next = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        try { localStorage.setItem('fs_user_theme', next); } catch(e) {}
        this.applyTheme(this.data.system?.theme || null);
        this.updateThemeToggleIcon(next);
        this.applyThemeLogos(next);
    },
    
    applyThemeLogos(mode) {
        if (!this.data.system?.activeLogo) return;
        const currentLogo = mode === 'light' && this.data.system.activeLogoLight 
            ? this.data.system.activeLogoLight 
            : this.data.system.activeLogo;
            
        document.querySelectorAll('.navbar-logo img, .fs-footer-logo-img, #fs-splash-logo-img').forEach(img => {
            img.src = currentLogo;
        });
    },
    
    updateThemeToggleIcon(theme) {
        const icon = document.querySelector('.theme-toggle-btn i');
        if (icon) {
            icon.className = theme === 'light' ? 'ph ph-moon' : 'ph ph-sun-dim';
        }
    },

    buildDOM() {
        const currentMode = document.documentElement.getAttribute('data-theme') || 'dark';
        const toggleIconClass = currentMode === 'light' ? 'ph ph-moon' : 'ph ph-sun-dim';
        
        document.getElementById('app').innerHTML = `
            <header>
              <div class="nav-container">
                <a href="index.html" class="navbar-logo" title="FakeStyle — Streetwear Oversize">
                  <span class="logo" style="display:none;">Fake<span>Style</span>.</span>
                  <!-- La imagen se inyecta por applySystemSettings(); si no hay logo, se muestra el texto -->
                  <span class="logo-text-fallback logo">Fake<span>Style</span>.</span>
                </a>
                <nav class="nav-links" id="nav-categories"></nav>
                <div class="nav-right">
                  <div class="search-box" id="search-box-wrap"><input type="text" placeholder="Buscar drop..." id="search-input"><i class="ph ph-magnifying-glass"></i></div>
                  <button class="theme-toggle-btn" onclick="App.toggleUserTheme()" title="Cambiar tema" style="background:transparent;border:none;color:var(--text-color);font-size:1.35rem;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0.5rem;transition:transform 0.15s ease;" onactive="transform:scale(0.95);">
                    <i class="${toggleIconClass}"></i>
                  </button>
                  <button class="cart-btn" id="cart-btn" onclick="App.openCart()" title="Ver mi pedido">
                    <i class="ph ph-shopping-cart-simple"></i>
                    <span class="cart-btn-label">Mi Pedido</span>
                    <span class="cart-badge" id="cart-badge"></span>
                  </button>
                  <button class="nav-mobile-toggle" id="nav-mobile-toggle" title="Menú" aria-label="Abrir menú de categorías">
                    <i class="ph ph-list"></i>
                  </button>
                </div>
              </div>
            </header>
            <!-- ═══ PANEL MÓVIL ═══════════════════════════════════ -->
            <div class="nav-mobile-backdrop" id="nav-backdrop"></div>
            <div class="nav-mobile-panel" id="nav-mobile-panel" role="dialog" aria-modal="true" aria-label="Menú de categorías">
              <div class="nav-mobile-panel-header">
                <span class="logo" style="font-family:var(--font-display);font-size:1.4rem;letter-spacing:2px;">Fake<span style="color:var(--accent-color)">Style</span>.</span>
                <button class="nav-mobile-panel-close" id="nav-mobile-close" aria-label="Cerrar menú">
                  <i class="ph ph-x" style="font-size:1.2rem;"></i>
                </button>
              </div>
              <div class="nav-mobile-panel-body" id="nav-mobile-body">
                <!-- categorías se inyectan por JS -->
              </div>
              <div class="nav-mobile-panel-footer">
                <div class="nav-mobile-search">
                  <i class="ph ph-magnifying-glass"></i>
                  <input type="text" id="search-input-mobile" placeholder="Buscar drop...">
                </div>
              </div>
            </div>
            <section class="slider-container" id="main-slider" style="display:none;">
              <div class="slider-track" id="slider-track"></div>
              <div class="slider-overlay" id="slider-overlay"></div>
              <button class="slider-btn prev" id="slider-prev"><i class="ph ph-caret-left"></i></button>
              <button class="slider-btn next" id="slider-next"><i class="ph ph-caret-right"></i></button>
              <div class="slider-dots" id="slider-dots"></div>
              <button class="slider-overlay-toggle" id="slider-overlay-toggle" title="Activar/Desactivar overlay">
                <i class="ph ph-eye" id="slider-overlay-icon"></i>
              </button>
              <div class="hero-drop-counter" id="hero-drop-counter">
                <div class="hero-counter-line"></div>
                <strong id="hero-drop-num">0</strong> drops disponibles
                <div class="hero-counter-line"></div>
              </div>
            </section>
            <div class="fs-marquee-band" id="fs-marquee-band">
              <div class="fs-marquee-track" id="fs-marquee-track">
              </div>
            </div>
            <section class="trending-section" id="trending-section" style="display:none;">
                <h2 class="trending-header"><i class="ph-fill ph-fire"></i> Trending Oversize</h2>
                <div class="grid" id="trending-grid"></div>
            </section>
            <section class="order-tracker-section" id="order-tracker-section">
                <div class="order-tracker-inner">
                    <div class="order-tracker-label" id="tracker-toggle" onclick="App._toggleTracker()" style="cursor:pointer;display:flex;align-items:center;justify-content:space-between;">
                        <span><i class="ph ph-package"></i> ¿Tienes un pedido?</span>
                        <i class="ph ph-caret-down" id="tracker-caret" style="font-size:0.9rem;transition:transform 0.25s;"></i>
                    </div>
                    <div class="order-tracker-form" id="tracker-body" style="display:none;">
                        <input type="text" id="tracker-input" class="order-tracker-input"
                            placeholder="Ingresa tu código de pedido..." maxlength="12"
                            oninput="this.value=this.value.replace(/[^0-9]/g,'')"
                            onkeydown="if(event.key==='Enter')App.trackOrder()">
                        <button class="order-tracker-btn" onclick="App.trackOrder()">
                            <i class="ph ph-magnifying-glass"></i> Rastrear
                        </button>
                    </div>
                </div>
                <div class="order-tracker-result" id="order-tracker-result" style="display:none;"></div>
            </section>
            <section class="fs-about-section" id="about-section">
              <div class="fs-about-compact">
                <div class="fs-about-compact-left">
                  <span class="fs-about-eyebrow"><i class="ph ph-star-four"></i> Sobre Nosotros</span>
                  <h2 class="fs-about-heading-compact">No seguimos tendencias. <em>Las creamos.</em></h2>
                  <p class="fs-about-body-compact">Drops de <strong>streetwear</strong> inspirados en hip-hop, anime, vintage y cultura urbana.</p>
                </div>
                <div class="fs-about-compact-right">
                  <div class="fs-about-tags">
                    <span class="fs-about-tag"><i class="ph ph-microphone-stage"></i> Hip-Hop</span>
                    <span class="fs-about-tag"><i class="ph ph-flying-saucer"></i> Anime</span>
                    <span class="fs-about-tag"><i class="ph ph-vinyl-record"></i> Vintage</span>
                    <span class="fs-about-tag"><i class="ph ph-sneaker-move"></i> Urbano</span>
                  </div>
                  <button class="fs-about-cta" onclick="document.getElementById('catalog-header-bar').scrollIntoView({behavior:'smooth',block:'start'})">
                    Ver Drops <i class="ph ph-arrow-down"></i>
                  </button>
                </div>
              </div>
            </section>
            <section class="catalog-header-bar" id="catalog-header-bar">
              <div class="catalog-filter-row">
                <div class="catalog-filter-pills" id="filter-container"></div>
                <div class="catalog-search-sort">
                  <div class="catalog-sort-wrap">
                    <select id="catalog-sort" class="catalog-sort-select">
                      <option value="default">Ordenar: Destacados</option>
                      <option value="price-asc">Precio: Menor a Mayor</option>
                      <option value="price-desc">Precio: Mayor a Menor</option>
                      <option value="name-asc">Nombre: A-Z</option>
                      <option value="stock-desc">Mayor Stock</option>
                    </select>
                  </div>
                  <div class="catalog-results-info" id="catalog-results-info"></div>
                </div>
              </div>
            </section>
            <section class="catalog">
              <div class="grid" id="product-grid"></div>
              <div class="catalog-pagination" id="catalog-pagination"></div>
            </section>
            <footer class="fs-footer">
              <div class="fs-footer-inner">

                <!-- COL 1: Brand logo + marca JC -->
                <div class="fs-footer-brand">
                  ${this.data.system?.activeLogo
                    ? `<a href="index.html" class="fs-footer-logo-wrap"><img src="${(document.documentElement.getAttribute('data-theme') === 'light' && this.data.system.activeLogoLight) ? this.data.system.activeLogoLight : this.data.system.activeLogo}" alt="Logo" class="fs-footer-logo-img"></a>`
                    : `<a href="index.html" class="fs-footer-logo-wrap fs-footer-logo-jc" title="Inicio"><span class="fs-footer-jc-initials">JC</span></a>`
                  }
                  <p class="fs-footer-tagline">Streetwear & Oversize culture.</p>
                  <p class="fs-footer-copy">© ${new Date().getFullYear()} FakeStyle. Todos los derechos reservados.</p>

                </div>

                <!-- COL 2: Redes -->
                <div class="fs-footer-socials-block">
                  <h6 class="fs-footer-section-title">Síguenos en</h6>
                  <div class="fs-footer-socials">
                    ${this.data.system?.socials?.facebook ? `<a href="${this.data.system.socials.facebook}"  target="_blank" rel="noopener noreferrer" class="fs-social-link fs-social-fb"><i class="ph ph-facebook-logo"></i><span>Facebook</span></a>` : ''}
                    ${this.data.system?.socials?.instagram ? `<a href="${this.data.system.socials.instagram}" target="_blank" rel="noopener noreferrer" class="fs-social-link fs-social-ig"><i class="ph ph-instagram-logo"></i><span>Instagram</span></a>` : ''}
                    ${this.data.system?.socials?.tiktok ? `<a href="${this.data.system.socials.tiktok}"    target="_blank" rel="noopener noreferrer" class="fs-social-link fs-social-tt"><i class="ph ph-tiktok-logo"></i><span>TikTok</span></a>` : ''}
                  </div>
                </div>

                <!-- COL 3: Legal -->
                <div class="fs-footer-legal-block">
                  <h6 class="fs-footer-section-title">Legal &amp; Info</h6>
                  <ul class="fs-footer-links">
                    <li><a href="#" data-bs-toggle="modal" data-bs-target="#modalPrivacidad"><i class="ph ph-shield-check"></i><span>Política de Privacidad</span></a></li>
                    <li><a href="#" data-bs-toggle="modal" data-bs-target="#modalTerminos"><i class="ph ph-file-text"></i><span>Términos y Condiciones</span></a></li>
                    <li><a href="#" data-bs-toggle="modal" data-bs-target="#modalAccesibilidad"><i class="ph ph-wheelchair"></i><span>Accesibilidad</span></a></li>
                    <li><a href="#" data-bs-toggle="modal" data-bs-target="#modalPropiedad"><i class="ph ph-copyright"></i><span>Propiedad Intelectual</span></a></li>
                  </ul>
                </div>

                <!-- COL 4: Marca del desarrollador -->
                <div class="fs-footer-dev-col">
                  <h6 class="fs-footer-section-title">Nuestra Marca</h6>
                  <div class="fs-footer-dev-brand-wrap">
                    <div class="fs-footer-dev-logo-tooltip">
                      <img
                        src="uploads/logo-brand-footer.png"
                        alt="FakeStyle Brand"
                        class="fs-footer-dev-brand-img fs-footer-brand-mark"
                        loading="lazy"
                        onerror="this.style.opacity='0.15'"
                      >
                      <span class="fs-footer-dev-tooltip-text">FakeStyle. Streetwear & Oversize.</span>
                    </div>
                  </div>
                </div>

              </div>
              <div class="fs-footer-bottom">
                <a href="login.html" class="fs-footer-admin-link"><i class="ph ph-lock-key"></i> Acceso Propietario</a>
              </div>

            </footer>
            <!-- ── CARRITO / PANEL DE PEDIDO ─────────────────── -->
            <div id="cart-modal" class="cart-modal-overlay hidden">
              <div id="cart-panel" style="background:var(--bg-secondary);border-left:1px solid var(--border-color);width:100%;max-width:480px;height:100vh;overflow-y:auto;display:flex;flex-direction:column;z-index:2000 !important;position:relative;">
                <div class="fs-bottom-sheet-handle"></div>
                <div style="padding:1.5rem 1.5rem 1rem;border-bottom:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;background:var(--bg-secondary);z-index:1;">
                  <div style="display:flex;align-items:center;gap:0.7rem;">
                    <i class="ph ph-package" style="font-size:1.4rem;color:var(--accent-color);"></i>
                    <h3 style="font-family:var(--font-heading);text-transform:uppercase;font-size:1rem;font-weight:900;letter-spacing:1px;">Mi Pedido</h3>
                  </div>
                  <button onclick="App.closeCart()" style="background:none;border:none;color:var(--text-secondary);font-size:1.4rem;cursor:pointer;padding:0.3rem;line-height:1;"><i class="ph ph-x"></i></button>
                </div>
                <div id="cart-items" style="flex:1;padding:1rem 1.5rem;display:flex;flex-direction:column;gap:0.8rem;"></div>
                <div id="cart-checkout" style="padding:1.2rem 1.5rem;border-top:1px solid var(--border-subtle);background:var(--bg-secondary);position:sticky;bottom:0;"></div>
              </div>
            </div>
            <!-- ═══ BARRA DE NAVEGACIÓN INFERIOR (ESTILO APP NATIVA MÓVIL) ═══ -->
            <div class="fs-bottom-nav" id="fs-bottom-nav">
              <a href="#" class="fs-bottom-nav-item active" onclick="App.navigateToHome(event)">
                <i class="ph ph-house"></i>
                <span>Inicio</span>
              </a>
              <a href="#" class="fs-bottom-nav-item" onclick="App.navigateToCatalog(event)">
                <i class="ph ph-sparkles"></i>
                <span>Drops</span>
              </a>
              <a href="#" class="fs-bottom-nav-item" onclick="App.openMobileMenu(event)">
                <i class="ph ph-squares-four"></i>
                <span>Categorías</span>
              </a>
              <a href="#" class="fs-bottom-nav-item" onclick="App.openCart(event)">
                <i class="ph ph-shopping-bag"></i>
                <span class="fs-bottom-nav-badge" id="bottom-cart-badge" style="display:none;"></span>
                <span>Mi Pedido</span>
              </a>
              <a href="#" class="fs-bottom-nav-item" onclick="App.scrollToTracker(event)">
                <i class="ph ph-package"></i>
                <span>Rastrear</span>
              </a>
            </div>`;
    },

    // ── SLIDER ────────────────────────────────────────────────────
    renderSliders() {
        const track = document.getElementById('slider-track');
        const dots = document.getElementById('slider-dots');
        const sliders = this.data.sliders || [];
        if (sliders.length > 0) {
            // Preload primer slide — LCP boost
            if (sliders[0]?.img) {
                const existing = document.getElementById('fs-hero-preload');
                if (!existing) {
                    const link = document.createElement('link');
                    link.id = 'fs-hero-preload';
                    link.rel = 'preload';
                    link.as = 'image';
                    link.href = sliders[0].img;
                    link.setAttribute('fetchpriority', 'high');
                    document.head.appendChild(link);
                }
            }
            document.getElementById('main-slider').style.display = 'block';
            track.innerHTML = ''; dots.innerHTML = '';
            sliders.forEach((s, i) => {
                const st          = s.style || {};
                const titleFont   = st.titleFont  || '';
                const tagFont     = st.tagFont    || '';
                const descFont    = st.descFont   || '';
                const titleColor  = st.titleColor || '';
                const tagColor    = st.tagColor   || '';
                const descColor   = st.descColor  || '';
                const titleSize   = st.titleSize  || '';
                const tagSize     = st.tagSize    || '';
                const descSize    = st.descSize   || '';
                const align       = st.align      || 'center';
                const shadow      = st.textShadow || '';
                const lineH       = st.lineHeight || '';
                const titleStyle  = [
                    titleFont  ? `font-family:${titleFont}`   : '',
                    titleColor ? `color:${titleColor}`        : '',
                    titleSize  ? `font-size:${titleSize}`     : '',
                    shadow     ? `text-shadow:${shadow}`      : '',
                    lineH      ? `line-height:${lineH}`       : '',
                ].filter(Boolean).join(';');
                const tagStyle = [
                    tagFont    ? `font-family:${tagFont}`     : '',
                    tagColor   ? `color:${tagColor}`          : '',
                    tagSize    ? `font-size:${tagSize}`       : '',
                    shadow     ? `text-shadow:${shadow}`      : '',
                ].filter(Boolean).join(';');
                const descStyle = [
                    descFont   ? `font-family:${descFont}`    : '',
                    descColor  ? `color:${descColor}`         : '',
                    descSize   ? `font-size:${descSize}`      : '',
                    shadow     ? `text-shadow:${shadow}`      : '',
                ].filter(Boolean).join(';');
                const contentAlign = align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center';
                track.innerHTML += `<div class="slide ${i === 0 ? 'active' : ''}">
                    <div class="slide-bg" style="background-image:url('${s.img}')"></div>
                    <div class="slide-content" style="text-align:${align};align-items:${contentAlign};">
                        ${(s.showTag !== false && s.tag) ? `<div class="slide-tag" style="${tagStyle}">${s.tag}</div>` : ''}
                        ${(s.showTitle !== false && s.title) ? `<h1 style="${titleStyle}">${s.title}</h1>` : ''}
                        ${(s.showDesc !== false && s.desc) ? `<p style="${descStyle}">${s.desc}</p>` : ''}
                        ${s.showCta !== false ? `
                        <div class="fs-hero-cta-group">
                            <div class="fs-hero-btn-row fs-hero-btn-row--single">
                                <button class="hero-cta hero-cta--full" onclick="document.querySelector('#catalog-header-bar').scrollIntoView({behavior:'smooth', block:'start'})">
                                    <i class="ph ph-fire"></i> Ver drops
                                </button>
                            </div>

                            <div class="fs-hero-social-proof">
                                <div class="fs-hero-social-avatars">
                                    <img src="uploads/avatar_1.png" alt="Happy Customer">
                                    <img src="uploads/avatar_2.png" alt="Happy Customer">
                                    <img src="uploads/avatar_3.png" alt="Happy Customer">
                                    <div class="fs-hero-social-more">100+</div>
                                </div>
                                <div class="fs-hero-social-text">
                                    <div class="fs-hero-social-stars">
                                        <i class="ph-fill ph-star"></i>
                                        <i class="ph-fill ph-star"></i>
                                        <i class="ph-fill ph-star"></i>
                                        <i class="ph-fill ph-star"></i>
                                        <i class="ph-fill ph-star"></i>
                                    </div>
                                    <span>Más de <strong>100</strong> personas satisfechas</span>
                                </div>
                            </div>
                        </div>
                        ` : ''}
                    </div>
                </div>`;
                dots.innerHTML += `<div class="dot ${i === 0 ? 'active' : ''}" data-index="${i}"></div>`;
            });
            this.initSliderLogic();
            // Apply initial overlay visibility from system setting
            const overlayDiv = document.getElementById('slider-overlay');
            if (overlayDiv) {
                const overlayOn = this.data.system?.sliderOverlay !== false;
                overlayDiv.style.opacity = overlayOn ? '1' : '0';
            }
        }
    },

    initSliderLogic() {
        const slides = document.querySelectorAll('.slide');
        const dots = document.querySelectorAll('.dot');
        if (slides.length <= 1) return;
        let current = 0, interval;
        const goTo = idx => {
            slides[current].classList.remove('active');
            if (dots[current]) dots[current].classList.remove('active');
            current = (idx + slides.length) % slides.length;
            slides[current].classList.add('active');
            if (dots[current]) dots[current].classList.add('active');
        };
        const reset = () => { clearInterval(interval); interval = setInterval(() => goTo(current + 1), 6000); };
        document.getElementById('slider-prev').addEventListener('click', () => { goTo(current - 1); reset(); });
        document.getElementById('slider-next').addEventListener('click', () => { goTo(current + 1); reset(); });
        dots.forEach(dot => dot.addEventListener('click', e => { goTo(parseInt(e.target.dataset.index)); reset(); }));
        // ── Swipe touch support ──
        const track = document.getElementById('slider-track');
        if (track) {
            let tx = 0;
            track.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
            track.addEventListener('touchend', e => {
                const dx = e.changedTouches[0].clientX - tx;
                if (Math.abs(dx) > 50) { dx < 0 ? goTo(current + 1) : goTo(current - 1); reset(); }
            }, { passive: true });
        }
        reset();
    },

    // ── PRODUCTS ──────────────────────────────────────────────────
    getBadgesHtml(p) {
        const stock = parseInt(p.stock) || 0;
        let h = '<div class="badges-container">';
        if (stock <= 0) h += `<span class="card-badge sold-out">SOLD OUT</span>`;
        else if (stock <= 5) h += `<span class="card-badge low-stock">LOW STOCK</span>`;
        if (p.isLimited) h += `<span class="card-badge drop">DROP LIMITADO</span>`;
        if (this.trendingIds.includes(p.id)) h += `<span class="card-badge trending">TRENDING</span>`;
        if (p.createdAt && (Date.now() - p.createdAt) < 604800000) h += `<span class="card-badge new">NEW</span>`;
        h += '</div>'; return h;
    },

    getProductHtml(p) {
        const stock = parseInt(p.stock) || 0;
        const isSoldOut = stock <= 0;
        const stockText = isSoldOut
            ? '<div class="stock-counter out"><i class="ph ph-warning-circle"></i> Agotado</div>'
            : stock <= 5
                ? `<div class="stock-counter low"><i class="ph ph-fire"></i> ¡Solo ${stock} quedan!</div>`
                : `<div class="stock-counter"><i class="ph ph-package"></i> ${stock} unidades disponibles</div>`;
        const isWishlisted = (this._getWishlist()).includes(p.id);
        const shareUrl = encodeURIComponent(window.location.origin + '/drop.php?id=' + p.id);
        return `<div class="card card-reveal" onclick="App._trackRecentlyViewed(${p.id})">
            <div class="card-img" data-cat="${esc(p.category)}">
                ${this.getBadgesHtml(p)}
                <img src="${p.img}" alt="${p.name}" loading="lazy" onerror="this.src='https://placehold.co/400x380/111/333?text=FakeStyle'">
                <button class="card-wishlist-btn${isWishlisted ? ' saved' : ''}" onclick="event.stopPropagation();App.toggleWishlist(${p.id},this)" aria-label="Guardar en wishlist"><i class="ph${isWishlisted ? '-fill' : ''} ph-heart"></i></button>
                <button class="card-share-btn" onclick="event.stopPropagation();App.shareProduct(${p.id})" title="Compartir drop"><i class="ph ph-share-network"></i></button>
            </div>
            <div class="card-body">
                <div class="card-category">${esc(p.category)}</div>
                <h3 class="card-title">${esc(p.name)}</h3>
                <div class="card-price">$${parseFloat(p.price).toFixed(2)}</div>
                ${stockText}
                <div class="card-actions">
                    <button class="btn-quickview" onclick="event.stopPropagation();App.openQuickView(${p.id})"><i class="ph ph-eye"></i> Quick View</button>
                    <a href="drop.php?id=${p.id}" class="btn-drop-cta" onclick="event.stopPropagation();" title="Página del Drop">Ver Drop <i class="ph ph-arrow-right"></i></a>
                </div>
            </div>
        </div>`;
    },

    renderTrending() {
        const trendings = this.data.products.filter(p => this.trendingIds.includes(p.id) && p.status !== 'Inactivo');
        if (trendings.length > 0) {
            document.getElementById('trending-section').style.display = 'block';
            document.getElementById('trending-grid').innerHTML = trendings.map(p => this.getProductHtml(p)).join('');
        }
    },

    renderFilters() {
        const container = document.getElementById('filter-container');
        const nav = document.getElementById('nav-categories');
        const activeProds = (this.data.products || []).filter(p => p.status !== 'Inactivo');
        const countFor = cat => activeProds.filter(p => cat === 'All' || p.category === cat).length;
        let cats = `<button class="filter-btn active" data-cat="All">Todo <span class="filter-count">(${countFor('All')})</span></button>`;
        let navs = `<a href="#" class="active" data-cat="All">All</a>`;
        (this.data.categories || []).forEach(c => {
            if (c.status === 'Activa') {
                const n = countFor(c.name);
                cats += `<button class="filter-btn" data-cat="${c.name}">${c.name} <span class="filter-count">(${n})</span></button>`;
                navs += `<a href="#" data-cat="${c.name}">${c.name}</a>`;
            }
        });
        container.innerHTML = cats; nav.innerHTML = navs;
    },

    _getFilteredProducts() {
        return this.data.products.filter(p => {
            if (p.status === 'Inactivo') return false;
            return (this.currentCategory === 'All' || p.category === this.currentCategory)
                && p.name.toLowerCase().includes(this.searchQuery.toLowerCase());
        });
    },

    _sortProducts(list) {
        const arr = [...list];
        switch (this._sortMode) {
            case 'price-asc': return arr.sort((a, b) => a.price - b.price);
            case 'price-desc': return arr.sort((a, b) => b.price - a.price);
            case 'name-asc': return arr.sort((a, b) => a.name.localeCompare(b.name));
            case 'stock-desc': return arr.sort((a, b) => (parseInt(b.stock) || 0) - (parseInt(a.stock) || 0));
            default: return arr;
        }
    },

    renderProducts() {
        const grid = document.getElementById('product-grid');
        const pgEl = document.getElementById('catalog-pagination');
        const infoEl = document.getElementById('catalog-results-info');
        const filtered = this._sortProducts(this._getFilteredProducts());
        const total = filtered.length;
        const pages = Math.ceil(total / this._pageSize);
        if (this._currentPage > pages && pages > 0) this._currentPage = pages;
        if (this._currentPage < 1) this._currentPage = 1;
        const start = (this._currentPage - 1) * this._pageSize;
        const paged = filtered.slice(start, start + this._pageSize);

        if (infoEl) infoEl.textContent = total > 0 ? `${total} drop${total !== 1 ? 's' : ''} encontrado${total !== 1 ? 's' : ''}` : '';

        if (!paged.length) {
            const hasSearch = this.searchQuery.trim().length > 0;
            const hasCatFilter = this.currentCategory !== 'All';
            // Suggest up to 3 products from other categories
            const suggestions = hasSearch
                ? this.data.products.filter(p => p.status !== 'Inactivo').slice(0, 3)
                : [];
            const suggestHtml = suggestions.length
                ? `<div style="margin-top:1.5rem;display:flex;flex-wrap:wrap;justify-content:center;gap:1rem;">
                    <p style="width:100%;font-size:0.78rem;color:var(--text-secondary);text-transform:uppercase;letter-spacing:1px;">Quizás te interese:</p>
                    ${suggestions.map(p => `
                        <div onclick="App.openQuickView(${p.id})" style="cursor:pointer;background:var(--card-bg);border:1px solid var(--border-color);border-radius:10px;padding:0.8rem;display:flex;gap:0.8rem;align-items:center;min-width:200px;max-width:260px;transition:border-color 0.2s;" onmouseover="this.style.borderColor='var(--surface-hover)'" onmouseout="this.style.borderColor='var(--border-color)'">
                            <img src="${p.img}" style="width:44px;height:44px;object-fit:cover;border-radius:6px;flex-shrink:0;" onerror="this.src='https://placehold.co/44x44/111/333?text=FS'">
                            <div><div style="font-size:0.85rem;font-weight:700;color:var(--text-secondary);">${p.name}</div><div style="font-size:0.78rem;color:#FF0000;font-weight:700;">$${parseFloat(p.price).toFixed(2)}</div></div>
                        </div>`).join('')}
                    </div>`
                : '';
            grid.innerHTML = `
                <div style="grid-column:1/-1;text-align:center;padding:3rem 1rem;">
                    <div style="font-size:3rem;margin-bottom:1rem;">${hasSearch ? '🔍' : '📦'}</div>
                    <p style="font-size:1.1rem;font-weight:900;color:var(--text-secondary);text-transform:uppercase;letter-spacing:1px;margin-bottom:0.5rem;">
                        ${hasSearch ? 'NO SE ENCONTRÓ LO QUE BUSCAS O DROPS' : 'Sin drops en esta categoría'}
                    </p>
                    <p style="color:var(--text-secondary);font-size:0.88rem;max-width:380px;margin:0 auto;">
                        ${hasSearch
                    ? `No hay resultados para <strong style="color:var(--text-secondary);">"${this.searchQuery}"</strong>. Intenta con otro nombre o explora todos los drops.`
                    : 'Pronto habrá nuevos drops disponibles. ¡Mantente al tanto!'}
                    </p>
                    ${hasSearch || hasCatFilter
                    ? `<button onclick="App.searchQuery='';App.currentCategory='All';App._currentPage=1;document.getElementById('search-input').value='';var _mi=document.getElementById('search-input-mobile');if(_mi)_mi.value='';document.querySelectorAll('.filter-btn').forEach(b=>b.classList.toggle('active',b.dataset.cat==='All'));App.renderProducts();"
                            style="margin-top:1.2rem;background:rgba(255,0,0,0.1);border:1px solid rgba(255,0,0,0.3);color:#FF6666;padding:0.55rem 1.4rem;border-radius:8px;cursor:pointer;font-family:inherit;font-weight:700;font-size:0.82rem;text-transform:uppercase;letter-spacing:0.5px;transition:all 0.2s;" onmouseover="this.style.background='rgba(255,0,0,0.2)'" onmouseout="this.style.background='rgba(255,0,0,0.1)'">
                            <i class="ph ph-x-circle"></i> Ver todos los drops
                          </button>`
                    : ''}
                    ${suggestHtml}
                </div>`;
        } else {
            grid.innerHTML = paged.map(p => this.getProductHtml(p)).join('');
            this._observeCards();
            this._renderRecentlyViewed();
        }

        // Pagination
        if (pgEl) {
            if (pages <= 1) { pgEl.innerHTML = ''; return; }
            let html = '<div class="pagination-inner">';
            html += `<button class="pg-btn pg-prev" onclick="App.goPage(${this._currentPage - 1})" ${this._currentPage <= 1 ? 'disabled' : ''}><i class="ph ph-caret-left"></i></button>`;
            for (let i = 1; i <= pages; i++) {
                html += `<button class="pg-btn ${i === this._currentPage ? 'active' : ''}" onclick="App.goPage(${i})">${i}</button>`;
            }
            html += `<button class="pg-btn pg-next" onclick="App.goPage(${this._currentPage + 1})" ${this._currentPage >= pages ? 'disabled' : ''}><i class="ph ph-caret-right"></i></button>`;
            html += '</div>';
            pgEl.innerHTML = html;
        }
    },

    goPage(p) {
        this._currentPage = p;
        this.renderProducts();
        document.querySelector('.catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },

    bindEvents() {
        const searchInput = document.getElementById('search-input');
        const searchBox   = document.getElementById('search-box-wrap');
        const mobilePanel = document.getElementById('nav-mobile-panel');
        let _searchDebounce;

        if (searchInput) {
            searchInput.addEventListener('input', e => {
                this.searchQuery = e.target.value;
                clearTimeout(_searchDebounce);
                _searchDebounce = setTimeout(() => { this._currentPage = 1; this.renderProducts(); }, 200);
            });
            searchInput.addEventListener('focus', () => { if (searchBox) searchBox.classList.add('search-active'); });
            searchInput.addEventListener('blur', () => { if (searchBox) searchBox.classList.remove('search-active'); });
        }

        const mobileSearchInput = document.getElementById('search-input-mobile');
        if (mobileSearchInput) {
            let _mSearchDebounce;
            mobileSearchInput.addEventListener('input', e => {
                this.searchQuery = e.target.value;
                if (searchInput) searchInput.value = e.target.value;
                clearTimeout(_mSearchDebounce);
                _mSearchDebounce = setTimeout(() => { this._currentPage = 1; this.renderProducts(); }, 200);
            });
        }

        const setCategory = cat => {
            this.currentCategory = cat; this._currentPage = 1;
            document.querySelectorAll('.filter-btn').forEach(el => el.classList.toggle('active', el.dataset.cat === cat));
            document.querySelectorAll('.nav-links a').forEach(el => el.classList.toggle('active', el.dataset.cat === cat));
            this._withTransition(() => this.renderProducts());
            const target = document.getElementById('catalog') || document.querySelector('.catalog');
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        };

        // Delegación Global de Clics (Toggle y Categorías)
        document.addEventListener('click', e => {
            if (e.target.closest('#nav-mobile-toggle')) { e.preventDefault(); this.openMobileMenu(); }
            if (e.target.closest('#nav-mobile-close') || e.target.id === 'nav-mobile-panel' || e.target.id === 'nav-backdrop') { this.closeMobileMenu(); }
            
            const catBtn = e.target.closest('.nav-mobile-cat-btn');
            if (catBtn && catBtn.dataset.cat) { 
                setCategory(catBtn.dataset.cat); 
                this.closeMobileMenu(); 
            }
        });

        document.getElementById('filter-container').addEventListener('click', e => {
            if (e.target.tagName === 'BUTTON' && e.target.dataset.cat) { e.preventDefault(); setCategory(e.target.dataset.cat); }
        });

        document.getElementById('nav-categories').addEventListener('click', e => {
            if (e.target.tagName === 'A' && e.target.dataset.cat) { e.preventDefault(); setCategory(e.target.dataset.cat); }
        });

        const sortEl = document.getElementById('catalog-sort');
        if (sortEl) sortEl.addEventListener('change', e => { this._sortMode = e.target.value; this._currentPage = 1; this.renderProducts(); });
        
        document.getElementById('close-modal').addEventListener('click', () => this._closeQV());
        document.getElementById('quick-view-modal').addEventListener('click', e => {
            if (e.target === document.getElementById('quick-view-modal')) this._closeQV();
        });

        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                this._closeQV();
                this.closeCart();
                if (mobilePanel && mobilePanel.classList.contains('is-open')) this.closeMobileMenu();
            }
        });

        document.getElementById('cart-modal').addEventListener('click', e => {
            if (e.target === document.getElementById('cart-modal')) this.closeCart();
        });

        const desktopMQ = window.matchMedia('(min-width: 992px)');
        const onDesktopBreakpoint = (e) => {
            if (e.matches && mobilePanel && mobilePanel.classList.contains('is-open')) this.closeMobileMenu();
        };
        try { desktopMQ.addEventListener('change', onDesktopBreakpoint); } catch(err) { desktopMQ.addListener(onDesktopBreakpoint); }
    },

    navigateToHome(e) {
        if (e) e.preventDefault();
        this._updateActiveTab(e?.currentTarget);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    navigateToCatalog(e) {
        if (e) e.preventDefault();
        this._updateActiveTab(e?.currentTarget);
        const target = document.getElementById('catalog-header-bar') || document.querySelector('.catalog');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },

    scrollToTracker(e) {
        if (e) e.preventDefault();
        this._updateActiveTab(e?.currentTarget);
        const target = document.getElementById('order-tracker-section');
        if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            const body = document.getElementById('tracker-body');
            const caret = document.getElementById('tracker-caret');
            if (body && body.style.display === 'none') {
                body.style.display = 'block';
                if (caret) caret.style.transform = 'rotate(180deg)';
            }
        }
    },

    _updateActiveTab(targetEl) {
        if (!targetEl) return;
        document.querySelectorAll('.fs-bottom-nav-item').forEach(el => el.classList.remove('active'));
        targetEl.classList.add('active');
    },

    _initBottomNavScrollObserver() {
        if (!('IntersectionObserver' in window)) return;
        const options = {
            root: null,
            rootMargin: '-20% 0px -60% 0px',
            threshold: 0
        };
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const id = entry.target.id;
                    let tabSelector = '';
                    if (id === 'main-slider' || id === 'trending-section') {
                        tabSelector = '.fs-bottom-nav-item[onclick*="navigateToHome"]';
                    } else if (id === 'catalog-header-bar' || id === 'product-grid' || entry.target.classList.contains('catalog')) {
                        tabSelector = '.fs-bottom-nav-item[onclick*="navigateToCatalog"]';
                    } else if (id === 'order-tracker-section') {
                        tabSelector = '.fs-bottom-nav-item[onclick*="scrollToTracker"]';
                    }
                    if (tabSelector) {
                        const tabEl = document.querySelector(tabSelector);
                        if (tabEl) {
                            document.querySelectorAll('.fs-bottom-nav-item').forEach(el => el.classList.remove('active'));
                            tabEl.classList.add('active');
                        }
                    }
                }
            });
        }, options);

        const targets = [
            document.getElementById('main-slider'),
            document.getElementById('trending-section'),
            document.querySelector('.catalog'),
            document.getElementById('order-tracker-section')
        ];
        targets.forEach(t => { if (t) observer.observe(t); });
    },

    openMobileMenu(e) {
        if (e) e.preventDefault();
        const tabEl = document.querySelector('.fs-bottom-nav-item[onclick*="openMobileMenu"]');
        if (tabEl) this._updateActiveTab(tabEl);
        const mobilePanel = document.getElementById('nav-mobile-panel');
        if (!mobilePanel) return;
        this.closeCart();
        
        // Handle backdrop and toggle icon directly (pure Design Engineering)
        const backdrop = document.getElementById('nav-backdrop');
        if (backdrop) backdrop.classList.add('visible');
        
        const toggleIcon = document.querySelector('#nav-mobile-toggle i');
        if (toggleIcon) toggleIcon.className = 'ph ph-x';

        const body = document.getElementById('nav-mobile-body');
        if (body) {
            const activeCats = (this.data.categories || []).filter(c => c.status === 'Activa');
            if (activeCats.length === 0 && (!this.data.products || this.data.products.length === 0)) {
                body.innerHTML = `<div style="padding:2rem;text-align:center;color:var(--text-secondary);font-size:0.8rem;"><i class="ph ph-circle-notch ph-spin" style="font-size:1.5rem;display:block;margin-bottom:0.5rem;"></i>Cargando drops...</div>`;
            } else {
                let html = `<button class="nav-mobile-cat-btn${this.currentCategory === 'All' ? ' active' : ''}" data-cat="All"><i class="ph ph-lightning"></i>Todos los drops</button>`;
                activeCats.forEach(c => {
                    html += `<button class="nav-mobile-cat-btn${this.currentCategory === c.name ? ' active' : ''}" data-cat="${c.name}"><i class="ph ph-tag"></i>${c.name}</button>`;
                });
                body.innerHTML = html;
            }
        }
        mobilePanel.classList.add('is-open');
        this._lockBodyScroll();
    },

    closeMobileMenu() {
        const mobilePanel = document.getElementById('nav-mobile-panel');
        if (!mobilePanel) return;
        mobilePanel.classList.remove('is-open');
        
        // Handle backdrop and toggle icon directly (pure Design Engineering)
        const backdrop = document.getElementById('nav-backdrop');
        if (backdrop) backdrop.classList.remove('visible');
        
        const toggleIcon = document.querySelector('#nav-mobile-toggle i');
        if (toggleIcon) toggleIcon.className = 'ph ph-list';

        // Restore body scroll after transition
        const delay = parseFloat(getComputedStyle(mobilePanel).transitionDuration) * 1000 || 320;
        setTimeout(() => {
            if (!mobilePanel.classList.contains('is-open')) {
                this._releaseBodyScroll();
            }
        }, delay);
    },

    bindOverlayToggle() {
        const btn = document.getElementById('slider-overlay-toggle');
        const overlay = document.getElementById('slider-overlay');
        const icon = document.getElementById('slider-overlay-icon');
        if (!btn || !overlay) return;

        // Leer estado guardado desde system settings (default: true)
        let overlayOn = this.data.system?.sliderOverlay !== false;

        const applyState = () => {
            // 1. Capa de gradiente (slider-overlay div)
            overlay.style.opacity = overlayOn ? '1' : '0';

            // 2. Brightness del slide-bg — con overlay ON: 0.4 (oscuro), OFF: 1.0 (imagen original)
            document.querySelectorAll('.slide-bg').forEach(bg => {
                bg.style.filter = overlayOn ? 'brightness(0.4)' : 'brightness(1)';
            });

            // 3. UI del botón toggle
            icon.className = overlayOn ? 'ph ph-eye' : 'ph ph-eye-slash';
            btn.title = overlayOn ? 'Desactivar overlay' : 'Activar overlay';
            btn.classList.toggle('overlay-off', !overlayOn);
        };

        applyState(); // aplicar estado inicial desde BD al cargar

        btn.addEventListener('click', () => {
            overlayOn = !overlayOn;
            applyState();
        });
    },

    _lockBodyScroll() {
        this._scrollLockCount++;
        if (this._scrollLockCount === 1) {
            document.body.style.overflow = 'hidden';
        }
    },

    _releaseBodyScroll() {
        this._scrollLockCount = Math.max(0, this._scrollLockCount - 1);
        if (this._scrollLockCount === 0) {
            document.body.style.overflow = '';
        }
    },

    _closeQV() {
        const checkoutPage = document.getElementById('fs-checkout-page');
        if (checkoutPage) {
            checkoutPage.classList.add('fs-checkout-hidden');
            if (this._closeCheckoutTimer) clearTimeout(this._closeCheckoutTimer);
            this._closeCheckoutTimer = setTimeout(() => {
                checkoutPage.style.display = 'none';
                this._releaseBodyScroll();
                this._closeCheckoutTimer = null;
            }, 350);
        }
        this._releaseFocus();
        this._activeDiscount = null;
    },

    // ── COLOR UTILS ───────────────────────────────────────────────
    // Mapa de colores para los chips visuales (español + inglés)
    _colorMap: window.COLOR_MAP || { negro: '#111111', black: '#111111', blanco: '#f0f0f0', white: '#f0f0f0', rojo: '#CC0000', red: '#CC0000' },

    _getDotColor(colorName, hexOverride) {
        // Si viene un HEX explícito válido del admin, usarlo con prioridad máxima
        if (hexOverride && /^#[0-9A-Fa-f]{3}([0-9A-Fa-f]{3})?$/i.test(hexOverride.trim())) {
            return hexOverride.trim();
        }
        const key = (colorName || '').toLowerCase().trim();
        // Buscar coincidencia exacta primero
        if (this._colorMap[key]) return this._colorMap[key];
        // Luego buscar coincidencia parcial
        for (const [k, v] of Object.entries(this._colorMap)) {
            if (key.includes(k) || k.includes(key)) return v;
        }
        // Fallback: generar color desde hash del nombre para consistencia visual
        let hash = 0;
        for (let i = 0; i < key.length; i++) hash = key.charCodeAt(i) + ((hash << 5) - hash);
        const h = Math.abs(hash) % 360;
        return `hsl(${h}, 40%, 35%)`;
    },

    // Determina si el color del swatch es claro (para texto oscuro/claro en chip activo)
    _isLightColor(hex) {
        const c = hex.replace('#', '');
        if (c.length < 6) return false;
        const r = parseInt(c.substr(0, 2), 16);
        const g = parseInt(c.substr(2, 2), 16);
        const b = parseInt(c.substr(4, 2), 16);
        // Fórmula de luminosidad percibida
        return (r * 299 + g * 587 + b * 114) / 1000 > 160;
    },

    // Normaliza colores: soporta string[], {name,obs}[] y {name,obs,hex}[]
    _normalizeColors(raw) {
        if (!Array.isArray(raw) || raw.length === 0) return [];
        return raw.map(c => typeof c === 'string'
            ? { name: c, obs: '', hex: '' }
            : { name: c.name || '', obs: c.obs || '', hex: c.hex || '' }
        );
    },

    // ── Selector de color: chips + confirmación ─────────────────
    _colorList: [],   // [{name, obs}] del producto abierto

    _buildColorSelector(rawColors) {
        const colors = this._normalizeColors(rawColors);
        if (!colors || colors.length === 0) {
            return this._buildColorSelector([
                { name: 'Washed Black', obs: '' },
                { name: 'Vintage Grey', obs: '' },
                { name: 'Acid Wash', obs: '' }
            ]);
        }

        // Guardar en memoria — preservar hex para uso en swatches
        this._colorList = colors.map(c => ({ name: c.name, obs: c.obs || '', hex: c.hex || '' }));

        // Un solo color — fijo, auto-seleccionado
        if (colors.length === 1) {
            const dot = this._getDotColor(colors[0].name, colors[0].hex);
            const obs = colors[0].obs
                ? `<div class="color-obs-note" id="qv-color-obs"><i class="ph ph-info"></i> ${colors[0].obs}</div>`
                : `<div class="color-obs-note hidden" id="qv-color-obs"></div>`;
            return `
            <div class="color-selector">
                <span class="color-selector-label"><i class="ph ph-palette"></i> Color disponible</span>
                <div class="color-chips">
                    <span class="color-chip color-chip--fixed">
                        <span class="chip-dot" style="background:${dot};"></span>
                        ${colors[0].name}
                        <i class="ph ph-check" style="color:#00C86E;margin-left:2px;"></i>
                    </span>
                </div>
                ${obs}
                <input type="hidden" id="qv-color" value="${colors[0].name}">
            </div>`;
        }

        // Múltiples colores — chips con índice numérico y color de swatch correcto
        const chips = colors.map((c, i) => {
            const dot = this._getDotColor(c.name, c.hex);
            const isLight = this._isLightColor(dot.startsWith('#') ? dot : '#555555');
            return `<button type="button" class="color-chip" data-ci="${i}" data-color-hex="${dot}" data-color-light="${isLight}" tabindex="0"
                onclick="App._pickColor(${i})" title="${c.name.replace(/"/g, '&quot;')}">
                <span class="chip-dot" style="background:${dot};border-color:${isLight ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.2)'};"></span>
                ${c.name}
            </button>`;
        }).join('');

        return `
        <div class="color-selector" id="qv-color-selector">
            <div class="color-selector-header">
                <span class="color-selector-label">
                    <i class="ph ph-palette"></i> Color <span style="color:#FF5555;font-size:0.7rem;vertical-align:middle;">*</span>
                </span>
                <span class="color-pick-required" id="qv-color-hint">— elige uno</span>
            </div>
            <div class="color-chips" id="qv-color-chips">${chips}</div>
            <div class="color-selection-confirm hidden" id="qv-color-badge">
                <span class="csc-dot" id="qv-badge-swatch"></span>
                <div class="csc-body">
                    <span class="csc-label">Color seleccionado</span>
                    <strong class="csc-name" id="qv-badge-name"></strong>
                </div>
                <i class="ph ph-check-circle-fill csc-check-icon"></i>
                <button type="button" class="csc-change-btn" onclick="App._changeColor()">cambiar</button>
            </div>
            <div class="color-obs-note hidden" id="qv-color-obs"></div>
            <small id="qv-color-err" class="field-error" style="display:none;color:#FF5555;font-size:0.72rem;margin-top:0.2rem;"></small>
            <input type="hidden" id="qv-color" value="">
        </div>`;
    },

    // Click en un chip — confirma color al instante
    _pickColor(idx) {
        const c = this._colorList[idx];
        if (!c) return;

        const dot = this._getDotColor(c.name, c.hex);
        const isLight = this._isLightColor(dot.startsWith('#') ? dot : '#555555');

        // 1. Marcar chip activo con estilo basado en el color real del chip
        // Helper inline: convierte HEX #RRGGBB a rgba con opacidad
        const toRgba = (col, a) => {
            if (col && col.startsWith('#') && col.length === 7) {
                const rv = parseInt(col.slice(1, 3), 16);
                const gv = parseInt(col.slice(3, 5), 16);
                const bv = parseInt(col.slice(5, 7), 16);
                return `rgba(${rv},${gv},${bv},${a})`;
            }
            return col; // HSL u otro formato — sin opacidad
        };
        document.querySelectorAll('#qv-color-chips .color-chip').forEach((b, i) => {
            const active = (i === idx);
            b.classList.toggle('color-chip--active', active);
            if (active) {
                b.style.borderColor = dot;
                b.style.boxShadow = `0 0 0 3px ${toRgba(dot, 0.38)}, 0 4px 18px ${toRgba(dot, 0.28)}`;
                b.style.background = toRgba(dot, 0.14);
                b.style.color = isLight ? '#111' : '#fff';
            } else {
                b.style.borderColor = '';
                b.style.boxShadow = '';
                b.style.background = '';
                b.style.color = '';
            }
        });

        // 2. Guardar valor en input hidden — crítico para el pedido
        const hidden = document.getElementById('qv-color');
        if (hidden) hidden.value = c.name;

        // Limpiar mensajes de error del color al seleccionar
        const colorErrEl = document.getElementById('qv-color-err');
        if (colorErrEl) { colorErrEl.style.display = 'none'; colorErrEl.textContent = ''; }
        const colorBlock = document.querySelector('.qv-color-block');
        if (colorBlock) { colorBlock.style.outline = ''; colorBlock.style.boxShadow = ''; }

        // 3. Actualizar hint con checkmark y nombre del color
        const hint = document.getElementById('qv-color-hint');
        if (hint) {
            hint.innerHTML = `<span style="font-size:0.8rem;">✔</span> ${c.name}`;
            hint.style.color = dot.startsWith('hsl') ? '#00C86E' : dot;
            hint.style.fontWeight = '700';
            hint.style.fontStyle = 'normal';
        }

        // 4. Mostrar banda de confirmación con colores correctos
        const badge = document.getElementById('qv-color-badge');
        const swatch = document.getElementById('qv-badge-swatch');
        const name = document.getElementById('qv-badge-name');
        if (swatch) swatch.style.background = dot;
        if (name) name.textContent = c.name.toUpperCase();
        if (badge) {
            badge.classList.remove('hidden');
            // Adaptar colores del badge al color seleccionado
            badge.style.borderColor = dot;
            badge.style.background = isLight ? '#fff' : '#0f0f0f';
            if (name) name.style.color = isLight ? '#111' : '#fff';
            const lbl = badge.querySelector('.csc-label');
            if (lbl) lbl.style.color = isLight ? '#555' : '#888';
            const chgBtn = badge.querySelector('.csc-change-btn');
            if (chgBtn) {
                chgBtn.style.borderColor = isLight ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.15)';
                chgBtn.style.color = isLight ? '#444' : '#aaa';
                chgBtn.style.background = isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)';
            }
            const checkIcon = badge.querySelector('.csc-check-icon');
            if (checkIcon) checkIcon.style.color = dot.startsWith('hsl') ? '#00C86E' : dot;
        }

        // 5. Mantener chips visibles — el cliente puede cambiar su selección libremente
        // (No bloqueamos los chips; el botón "cambiar" sigue disponible como alternativa)
        const chipsDiv = document.getElementById('qv-color-chips');
        if (chipsDiv) {
            chipsDiv.style.opacity = '1';
            chipsDiv.style.pointerEvents = '';
        }

        // 6. Nota obs
        const obsEl = document.getElementById('qv-color-obs');
        if (obsEl) {
            if (c.obs) { obsEl.innerHTML = '<i class="ph ph-info"></i> ' + c.obs; obsEl.classList.remove('hidden'); }
            else { obsEl.innerHTML = ''; obsEl.classList.add('hidden'); }
        }
    },

    // _confirmColor: ya no se usa en el flujo principal (auto-confirmado en _pickColor)
    // Se mantiene por compatibilidad en caso de llamadas externas
    _confirmColor() {
        const nameEl = document.getElementById('qv-confirm-name');
        const color = nameEl?.textContent?.trim() || '';
        if (!color) return;
        const idx = this._colorList.findIndex(c => c.name === color);
        if (idx >= 0) this._pickColor(idx);
    },

    // Botón "Cambiar" — vuelve a mostrar los chips y resetea el estado
    _changeColor() {
        // Ocultar badge de confirmación
        const badge = document.getElementById('qv-color-badge');
        if (badge) badge.classList.add('hidden');

        // Limpiar input hidden
        const hidden = document.getElementById('qv-color');
        if (hidden) hidden.value = '';

        // Resetear chips — quitar estilos inline y clase activa
        document.querySelectorAll('#qv-color-chips .color-chip').forEach(b => {
            b.classList.remove('color-chip--active');
            b.style.borderColor = '';
            b.style.boxShadow = '';
            b.style.background = '';
            b.style.color = '';
        });

        // Restaurar div de chips visible
        const chipsDiv = document.getElementById('qv-color-chips');
        if (chipsDiv) {
            chipsDiv.style.opacity = '';
            chipsDiv.style.pointerEvents = '';
        }

        // Resetear hint al estado original
        const hint = document.getElementById('qv-color-hint');
        if (hint) {
            hint.textContent = '— elige uno';
            hint.style.color = '';
            hint.style.fontWeight = '';
            hint.style.fontStyle = '';
        }

        // Ocultar nota obs
        const obsEl = document.getElementById('qv-color-obs');
        if (obsEl) { obsEl.innerHTML = ''; obsEl.classList.add('hidden'); }
    },

    _selectColorChip(el) {
        const idx = parseInt(el.dataset.ci ?? '-1');
        if (idx >= 0) this._pickColor(idx);
    },

    // Genera el bloque de especificaciones técnicas — solo muestra campos con datos
    _buildMaterialBlock(p) {
        const specs = [
            { icon: 'ph-t-shirt', label: 'Material', val: p.material },
            { icon: 'ph-barbell', label: 'Gramaje', val: p.gramaje },
            { icon: 'ph-paint-brush', label: 'Acabado', val: p.acabado },
            { icon: 'ph-map-pin', label: 'Confección', val: p.origen },
            { icon: 'ph-drop', label: 'Lavado', val: p.cuidado },
        ].filter(s => s.val && s.val.trim());

        // Si no hay ningún dato de specs configurado, no mostrar el bloque
        if (!specs.length && !p.specNotas) return '';

        const items = specs.map(s =>
            `<li><i class="ph ${s.icon}"></i><strong>${s.label}:</strong><span>${s.val}</span></li>`
        ).join('');

        const notasHtml = p.specNotas
            ? `<div class="product-spec-notas"><i class="ph ph-note-pencil"></i> ${p.specNotas}</div>`
            : '';

        return `<div class="product-material">
            <div class="product-material-title">
                <i class="ph ph-clipboard-text"></i> Especificaciones Técnicas
            </div>
            <ul class="product-material-list">${items}</ul>
            ${notasHtml}
        </div>`;
    },

    // ── QUICK VIEW ────────────────────────────────────────────────
    openQuickView(id) {
        const p = this.data.products.find(x => x.id == id);
        if (!p) return;
        this._activeDiscount = null;
        this._colorList = [];
        // Reset selector de color — limpiar clases E inline styles del QV anterior
        document.querySelectorAll('.color-chip--active').forEach(b => {
            b.classList.remove('color-chip--active');
            b.style.borderColor = '';
            b.style.boxShadow = '';
            b.style.background = '';
            b.style.color = '';
        });
        // Restaurar visibilidad del div chips
        const prevChipsDiv = document.getElementById('qv-color-chips');
        if (prevChipsDiv) { prevChipsDiv.style.opacity = ''; prevChipsDiv.style.pointerEvents = ''; }
        // Limpiar input hidden de color — crítico para evitar llevar color de producto anterior
        const prevColorHidden = document.getElementById('qv-color');
        if (prevColorHidden) prevColorHidden.value = '';
        // Limpiar bloque de color si tiene estilos de error previos
        const prevColorBlock = document.querySelector('.qv-color-block');
        if (prevColorBlock) { prevColorBlock.style.outline = ''; prevColorBlock.style.boxShadow = ''; }
        document.getElementById('qv-color-confirm')?.classList.add('hidden');
        document.getElementById('qv-color-badge')?.classList.add('hidden');
        const ordersCount = this.data.orders.filter(o => o.productId === id).reduce((a, c) => a + (c.quantity || 1), 0);
        const stock = parseInt(p.stock) || 0;
        const isSoldOut = stock <= 0;

        // Colores: desde p.colors (nuevo: array de {name,obs} o string[]), p.color legacy string, o vacío
        let rawColors = [];
        if (Array.isArray(p.colors) && p.colors.length > 0) {
            rawColors = p.colors;
        } else if (typeof p.color === 'string' && p.color.trim()) {
            rawColors = p.color.split(',').map(c => c.trim()).filter(Boolean);
        }

        // Tallas: desde p.sizes (array) o defaults oversize si no están configuradas
        const sizes = Array.isArray(p.sizes) && p.sizes.length > 0
            ? p.sizes
            : ['Oversize S', 'Oversize M', 'Oversize L', 'Oversize XL'];

        const sizesOptions = sizes.map(s => `<option>${s}</option>`).join('');
        const colorSelectorHtml = this._buildColorSelector(rawColors);
        const sizeSelectorHtml = `
            <div class="col-12">
                <label class="field-label" style="display:flex;align-items:center;justify-content:space-between;">Talla <span class="req">*</span><button type="button" class="size-guide-btn" onclick="App.openSizeGuide()"><i class="ph ph-ruler"></i> ¿Cuál es mi talla?</button></label>
                <select id="qv-size" class="pro-input w-100">${sizesOptions}</select>
            </div>`;
        const materialHtml = this._buildMaterialBlock(p);

        document.getElementById('modal-body').innerHTML = `

                <!-- ══ TOPBAR ══ -->
                <div class="fs-co-topbar">
                    <div class="fs-co-topbar-left">
                        <button class="fs-co-back-btn" onclick="App._closeQV()">
                            <i class="ph ph-arrow-left"></i> Volver
                        </button>
                    </div>
                    <div class="fs-co-topbar-center">
                        <span class="fs-co-title">Realizar Pedido</span>
                    </div>
                    <div class="fs-co-topbar-right">
                        <div class="fs-urgency-pill" id="fs-urgency-bar">
                            <i class="ph ph-clock-countdown"></i>
                            <span id="fs-urgency-timer">10:00</span>
                        </div>
                    </div>
                </div>

                <!-- ══ BARRA DE PROGRESO ══ -->
                <div class="ch-progress-bar">
                    <div class="ch-progress" id="checkout-progress" role="progressbar" aria-valuenow="1" aria-valuemin="1" aria-valuemax="4" aria-label="Paso 1 de 4: Datos">
                        <div class="ch-step active" id="ch-prog-1" aria-current="step"><div class="ch-step-num">1</div><span>Datos</span></div>
                        <div class="ch-line"></div>
                        <div class="ch-step" id="ch-prog-2"><div class="ch-step-num">2</div><span>Dirección</span></div>
                        <div class="ch-line"></div>
                        <div class="ch-step" id="ch-prog-3"><div class="ch-step-num">3</div><span>Pedido</span></div>
                        <div class="ch-line"></div>
                        <div class="ch-step" id="ch-prog-4"><div class="ch-step-num">4</div><span>Confirmar</span></div>
                    </div>
                </div>

                <!-- ══ CUERPO ══ -->
                <div class="fs-co-body">
                <div class="fs-co-steps-col">

                <!-- ══ SLIDER DE PASOS ══ -->
                    <div class="wiz-stage-wrap">
                        <div class="wiz-stage" id="wiz-stage">

                            <!-- ▸ STEP 1 ──────────────────────────────── -->
                            <div class="wiz-panel" id="wiz-panel-1">
                                <div class="col-unified">
                                    <div class="cu-header">
                                        <div class="cs-icon"><i class="ph ph-user"></i></div>
                                        <h2 class="cu-title">TUS DATOS</h2>
                                    </div>
                                    <div class="row g-3">
                                        <div class="col-12">
                                            <label class="field-label">Nombre completo <span class="req">*</span></label>
                                            <input type="text" id="qv-name" class="pro-input w-100" placeholder="Ej: Juan Pérez" required oninput="App._saveCheckoutData()">
                                            <small id="qv-name-error" class="field-error"></small>
                                        </div>
                                        <div class="col-12">
                                            <label class="field-label">Teléfono <span class="req">*</span></label>
                                            <div class="phone-input-wrap pro-input" style="display:flex;align-items:center;gap:8px;padding:0 12px;">
                                                <i class="ph ph-whatsapp-logo" style="color:var(--text-secondary); margin-right:1rem; font-size:1.2rem;"></i>
                                                <input type="tel" id="qv-phone" placeholder="Ej: 1234-5678" required maxlength="9" oninput="App._formatPhone(this)" autocomplete="tel" style="background:none;border:none;outline:none;color:inherit;flex:1;font-size:inherit;">
                                                <span class="phone-check" id="qv-phone-check"></span>
                                            </div>
                                            <small id="qv-phone-error" class="field-error"></small>
                                        </div>
                                        ${colorSelectorHtml}
                                        ${sizeSelectorHtml}
                                    </div>
                                    <!-- Mobile-only toggle resumen -->
                                    <div class="ch-summary-toggle-wrap d-lg-none" style="margin-top:1rem;">
                                        <button type="button" class="ch-summary-toggle" onclick="this.classList.toggle('active'); document.getElementById('ch-sum-mobile').classList.toggle('open');">
                                            <span class="ch-toggle-left">
                                                <i class="ph ph-shopping-cart"></i>
                                                <span class="ch-toggle-text">Ver resumen del pedido</span>
                                            </span>
                                            <span class="ch-toggle-right" id="qv-toggle-price-val">$${parseFloat(p.price).toFixed(2)}</span>
                                        </button>
                                        <div class="ch-sum-collapsible" id="ch-sum-mobile"></div>
                                    </div>
                                    <div class="cu-cta-wrap">
                                        <button type="button" id="btn-next-1" class="btn-pro-checkout ch-btn-main cu-cta-btn w-100" onclick="App.nextWizardStep(1)">
                                            Siguiente <i class="ph ph-arrow-right"></i>
                                        </button>
                                    </div>
                                </div>
                            </div><!-- /wiz-panel-1 -->

                            <!-- ▸ STEP 2 ──────────────────────────────── -->
                            <div class="wiz-panel" id="wiz-panel-2">
                                <div class="col-unified">
                                    <div class="cu-header">
                                        <div class="cs-icon"><i class="ph ph-map-pin"></i></div>
                                        <h2 class="cu-title">DIRECCIÓN DE ENVÍO</h2>
                                    </div>
                                    <div class="row g-3">
                                        <div class="col-12 col-md-6">
                                            <label class="field-label">Departamento <span class="req">*</span></label>
                                            <select id="qv-dept" class="pro-input w-100" required onchange="App.onDeptChange()">
                                                ${ShippingCalc.deptOptionsHtml()}
                                            </select>
                                            <small id="qv-dept-err" class="field-error"></small>
                                        </div>
                                        <div class="col-12 col-md-6">
                                            <label class="field-label">Municipio <span class="req">*</span></label>
                                            <select id="qv-muni" class="pro-input w-100" required onchange="App.onMuniChange()" disabled>
                                                <option value="">Selecciona tu municipio</option>
                                            </select>
                                            <small id="qv-muni-err" class="field-error"></small>
                                        </div>
                                        <div class="col-12">
                                            <label class="field-label">Dirección exacta <span class="req">*</span></label>
                                            <textarea id="qv-address" class="pro-input w-100" placeholder="Ej: Colonia, calle, número de casa, referencias..." required style="min-height:80px;resize:vertical;"></textarea>
                                            <div style="font-size:0.72rem;color:var(--text-secondary);margin-top:0.3rem;"><i class="ph ph-info"></i> Entre más exacta, mejor podremos entregarte.</div>
                                            <small id="qv-address-err" class="field-error"></small>
                                            <div id="qv-shipping-msg" style="display:none;margin-top:0.5rem;padding:0.6rem 0.9rem;border-radius:6px;font-size:0.85rem;font-weight:600;"></div>
                                        </div>
                                    </div>
                                    <div class="cu-cta-wrap">
                                        <div class="d-flex gap-2">
                                            <button type="button" class="btn-outline-wizard flex-shrink-0" onclick="App.prevWizardStep(2)"><i class="ph ph-arrow-left"></i> Atrás</button>
                                            ${isSoldOut
                                                ? `<button type="button" class="btn-pro-checkout btn-sold-out-action cu-cta-btn flex-grow-1" onclick="App._closeQV();"><i class="ph ph-magnifying-glass"></i> VER SIMILARES</button>`
                                                : `<button type="button" id="btn-next-2" class="btn-pro-checkout ch-btn-main cu-cta-btn flex-grow-1" onclick="App.nextWizardStep(2)">Siguiente <i class="ph ph-arrow-right"></i></button>`
                                            }
                                        </div>
                                    </div>
                                </div>
                            </div><!-- /wiz-panel-2 -->

                            <!-- ▸ STEP 3 ──────────────────────────────── -->
                            <div class="wiz-panel" id="wiz-panel-3">
                                <div class="col-unified">
                                    <div class="cu-header">
                                        <div class="cs-icon"><i class="ph ph-package"></i></div>
                                        <h2 class="cu-title">INFORMACIÓN DEL PEDIDO</h2>
                                    </div>
                                    <div class="row g-3">
                                        <div class="col-12 col-md-6">
                                            <label class="field-label">Cantidad <span class="req">*</span></label>
                                            <input type="number" id="qv-qty" class="pro-input w-100" value="1" min="1" max="${stock}" ${isSoldOut ? 'disabled' : ''} oninput="App.updatePriceDisplay(${p.price})">
                                        </div>
                                        <div class="col-12">
                                            <label class="field-label">Notas (opcional)</label>
                                            <input type="text" id="qv-notes" class="pro-input w-100" placeholder="Ej: Referencias adicionales...">
                                        </div>
                                        <div class="col-12">
                                            <label class="field-label"><i class="ph ph-tag"></i> Código de descuento <span style="color:var(--text-secondary);font-size:0.68rem;font-weight:400;text-transform:none;">(opcional)</span></label>
                                            <div style="display:flex;gap:0.5rem;">
                                                <input type="text" id="qv-discount-code" placeholder="Ej: SAVE10" class="pro-input" maxlength="32" style="flex:1;" oninput="this.value=this.value.toUpperCase()" onkeydown="if(event.key==='Enter'){event.preventDefault();App.applyDiscount(${p.price});}">
                                                <button onclick="App.applyDiscount(${p.price})" style="background:var(--surface-color);border:1px solid rgba(255,255,255,0.15);color:var(--text-color);border-radius:8px;padding:0 1rem;cursor:pointer;font-size:0.8rem;white-space:nowrap;height:48px;transition:background 0.2s;" onmouseover="this.style.background='var(--surface-hover)'" onmouseout="this.style.background='var(--surface-color)'"><i class="ph ph-check"></i> Aplicar</button>
                                            </div>
                                            <div id="qv-discount-msg" class="discount-msg-box" style="margin-top:0.4rem;"></div>
                                        </div>
                                    </div>
                                    <div class="cu-cta-wrap">
                                        <div class="d-flex gap-2">
                                            <button type="button" class="btn-outline-wizard flex-shrink-0" onclick="App.prevWizardStep(3)"><i class="ph ph-arrow-left"></i> Atrás</button>
                                            ${isSoldOut
                                                ? `<button type="button" class="btn-pro-checkout btn-sold-out-action cu-cta-btn flex-grow-1" onclick="App._closeQV();"><i class="ph ph-magnifying-glass"></i> VER SIMILARES</button>`
                                                : `<button type="button" id="btn-next-3" class="btn-pro-checkout ch-btn-main cu-cta-btn flex-grow-1" onclick="App.nextWizardStep(3)">Revisar Pedido <i class="ph ph-arrow-right"></i></button>`
                                            }
                                        </div>
                                    </div>
                                </div>
                            </div><!-- /wiz-panel-3 -->

                            <!-- ▸ STEP 4 ──────────────────────────────── -->
                            <div class="wiz-panel" id="wiz-panel-4">
                                <div class="col-unified">
                                    <div class="cu-header">
                                        <div class="cs-icon"><i class="ph ph-check-circle"></i></div>
                                        <h2 class="cu-title">CONFIRMA TU PEDIDO</h2>
                                    </div>
                                    <div class="wiz-review-box">
                                        <div class="row g-2">
                                            <div class="col-12 col-md-6"><div class="wiz-rev-item"><strong>Nombre:</strong> <span id="wiz-rev-name"></span></div></div>
                                            <div class="col-12 col-md-6"><div class="wiz-rev-item"><strong>Teléfono:</strong> <span id="wiz-rev-phone"></span></div></div>
                                            <div class="col-12 col-md-6"><div class="wiz-rev-item"><strong>Envío a:</strong> <span id="wiz-rev-address"></span></div></div>
                                            <div class="col-12 col-md-6"><div class="wiz-rev-item"><strong>Talla:</strong> <span id="wiz-rev-size"></span></div></div>
                                        </div>
                                    </div>
                                    <button type="button" class="btn-outline-wizard w-100 mt-3" onclick="App.prevWizardStep(4)">
                                        <i class="ph ph-pencil"></i> Modificar datos
                                    </button>
                                    <div class="ch-trust-bar my-3">
                                        <div class="ch-trust-item"><i class="ph-fill ph-whatsapp-logo" style="color:#00e676;"></i><div>Confirmación por <strong>WhatsApp</strong></div></div>
                                        <div class="ch-trust-divider"></div>
                                        <div class="ch-trust-item"><i class="ph-fill ph-credit-card" style="color:#ffd54f;"></i><div>Pago contra entrega</div></div>
                                    </div>
                                    <div class="cu-cta-wrap">
                                        ${isSoldOut ? `
                                        <button class="btn-pro-checkout btn-sold-out-action cu-cta-btn w-100" onclick="App._closeQV()">
                                            <i class="ph ph-warning"></i> AGOTADO - EXPLORAR SIMILARES
                                        </button>` : `
                                        <!-- Botón principal: Añadir al carrito -->
                                        <button id="qv-add-cart-btn" data-pid="${p.id}" class="btn-pro-checkout ch-btn-main cu-cta-btn w-100" onclick="App.addToCart(${p.id})" style="margin-bottom:0.6rem;">
                                            <i class="ph ph-shopping-cart-simple"></i>
                                            <span>Añadir al Pedido</span>
                                        </button>
                                        <!-- Botón secundario: Pedir solo este ahora -->
                                        <button id="qv-submit-btn" data-pid="${p.id}" class="btn-outline-wizard w-100" onclick="App.handleCheckoutSubmit(${p.id})">
                                            <i class="ph ph-lightning"></i> Pedir solo este ahora
                                        </button>`}
                                        <div class="cu-cta-sub" style="margin-top:0.6rem;">
                                            <i class="ph ph-shield-check"></i> Al confirmar aceptas nuestros <a href="#" style="color:var(--text-secondary);">Términos y Condiciones</a>
                                        </div>
                                    </div>
                                </div>
                            </div><!-- /wiz-panel-4 -->

                        </div><!-- /wiz-stage -->
                    </div><!-- /wiz-stage-wrap -->
                </div><!-- /fs-co-steps-col -->

                <!-- ── RESUMEN ESTÁTICO (desktop, sticky) ── -->
                    <div class="wiz-summary-col" id="wiz-summary-col">
                        <div class="ch-summary-toggle-wrap">
                            <div class="ch-box ch-summary-sticky">
                                <div class="ch-box-title"><i class="ph ph-shopping-bag"></i> TU PEDIDO</div>
                                <div class="ch-product-row">
                                    <div class="ch-product-img" onclick="App.openLightbox('${p.img}','${esc(p.name)}')" style="cursor:zoom-in;" title="Ver imagen">
                                        <img src="${p.img}" alt="${esc(p.name)}" onerror="this.src='https://placehold.co/80x100/111/333?text=FS'">
                                    </div>
                                    <div class="ch-product-info">
                                        <h4>${esc(p.name)}</h4>
                                        ${ordersCount > 0 ? `<div class="qv-social-proof"><i class="ph-fill ph-users"></i><span><strong>${ordersCount}</strong> ${ordersCount === 1 ? 'persona lo compró' : 'personas lo compraron'}</span></div>` : ''}
                                        <div class="ch-product-meta" id="qv-summary-meta">Talla y color a elegir</div>
                                        <div class="ch-product-qty">Cantidad: <span id="qv-summary-qty">1</span></div>
                                        <div class="ch-product-price">$${parseFloat(p.price).toFixed(2)}</div>
                                        ${'share' in navigator ? `<button onclick="App.shareProduct(${p.id})" style="margin-top:0.5rem;background:none;border:none;color:var(--text-secondary);font-size:0.7rem;font-family:var(--font-heading);text-transform:uppercase;letter-spacing:1px;cursor:pointer;display:flex;align-items:center;gap:0.3rem;padding:0;"><i class='ph ph-share-network' style='font-size:0.9rem;'></i> Compartir</button>` : ''}
                                    </div>
                                </div>
                                <div class="ch-totals">
                                    <div class="ch-total-row"><span>Subtotal</span><span id="qv-summary-sub">$${parseFloat(p.price).toFixed(2)}</span></div>
                                    <div class="ch-total-row"><span>Envío</span><span id="qv-summary-ship">Pendiente</span></div>
                                    <div class="ch-total-divider"></div>
                                    <div class="ch-total-row ch-grand-total"><span>Total</span><span id="qv-summary-total" class="ch-price-red">$${parseFloat(p.price).toFixed(2)}</span></div>
                                    <span id="qv-price-display" data-base-price="${p.price}" style="display:none;"></span>
                                </div>
                            </div>
                            <div class="ch-box ch-help-compact mt-2">
                                <div class="ch-help-row">
                                    <i class="ph ph-whatsapp-logo" style="color:#25d366;font-size:1.1rem;flex-shrink:0;"></i>
                                    <span style="font-size:0.78rem;color:var(--text-secondary);flex:1;">¿Necesitas ayuda?</span>
                                    <a href="#" class="ch-btn-wa-mini"><i class="ph ph-arrow-right"></i></a>
                                </div>
                            </div>
                        </div>
                    </div><!-- /wiz-summary-col -->

                </div><!-- /fs-co-body -->

                <!-- ══ FOOTER ══ -->
                ${this.data.system?.shippingMessage ? `<div class="ch-shipping-note"><i class="ph ph-info"></i> ${this.data.system.shippingMessage}</div>` : ""}
                <div class="ch-footer-features">
                    <div class="ch-feat"><i class="ph ph-truck"></i><div><strong>Entrega rápida</strong><span>A todo el país</span></div></div>
                    <div class="ch-feat"><i class="ph ph-wallet"></i><div><strong>Pago contra entrega</strong><span>Paga al recibir</span></div></div>
                    <div class="ch-feat"><i class="ph ph-shield-check"></i><div><strong>Compra segura</strong><span>SSL encriptado</span></div></div>
                    <div class="ch-feat"><i class="ph ph-headset"></i><div><strong>Soporte 24/7</strong><span>Siempre disponibles</span></div></div>
                </div>
                <div class="ch-copyright">© ${new Date().getFullYear()} FakeStyle. Todos los derechos reservados.</div>

                <!-- ══ BOTÓN FLOTANTE WHATSAPP ══ -->
                <a href="${(this.data.system?.whatsappNumber || this.data.system?.socials?.whatsapp) ? 'https://wa.me/' + (this.data.system.whatsappNumber || this.data.system.socials.whatsapp).replace(/\D/g,'') : '#'}"
                   target="_blank" rel="noopener noreferrer"
                   class="fs-wa-float" id="fs-wa-float" title="¿Necesitas ayuda? Escríbenos"
                   onclick="if(this.getAttribute('href')==='#'){event.preventDefault();}">
                    <i class="ph ph-whatsapp-logo"></i>
                    <span class="fs-wa-float-label">¿Ayuda?</span>
                </a>

            `;
                // Open the checkout page (full-screen, replaces catalog)
                const checkoutPage = document.getElementById('fs-checkout-page');
                if (checkoutPage) {
                    if (this._closeCheckoutTimer) clearTimeout(this._closeCheckoutTimer);
                    this._closeCheckoutTimer = null;
                    checkoutPage.style.display = '';
                    // Force reflow so display change takes effect before transition
                    checkoutPage.offsetHeight;
                    checkoutPage.classList.remove('fs-checkout-hidden');
                    checkoutPage.scrollTop = 0;
                    this._lockBodyScroll();
                    setTimeout(() => this._trapFocus(checkoutPage), 50);
                }

                // ── Urgency countdown timer ───────────────────────
                this._startUrgencyTimer();

                // ── Restore saved form data from localStorage ─────
                this._restoreCheckoutData(p.id);

                // ── Fix WA help mini button with real number ──────
                const waNum = this.data.system?.whatsappNumber || this.data.system?.socials?.whatsapp;
                const waMsg = this.data.system?.whatsappMessage || 'Hola FakeStyle, necesito ayuda con mi pedido.';
                if (waNum) {
                    document.querySelectorAll('.ch-btn-wa-mini').forEach(a => {
                        a.href = 'https://wa.me/' + waNum.replace(/\D/g,'') + '?text=' + encodeURIComponent(waMsg);
                        a.target = '_blank';
                        a.rel = 'noopener noreferrer';
                    });
                }

                // ── Show shipping estimate badge in step 1 ────────
                this._showShippingEstimate(p.price);
    },

    // ── Urgency countdown timer ───────────────────────────────────
    _startUrgencyTimer() {
        if (this._urgencyInterval) clearInterval(this._urgencyInterval);
        let remaining = 10 * 60;
        const el  = document.getElementById('fs-urgency-timer');
        const bar = document.getElementById('fs-urgency-bar');
        if (!el) return;
        const update = () => {
            if (remaining <= 0) {
                clearInterval(this._urgencyInterval);
                if (bar) bar.style.opacity = '0.3';
                el.textContent = '00:00';
                return;
            }
            const m = String(Math.floor(remaining / 60)).padStart(2, '0');
            const s = String(remaining % 60).padStart(2, '0');
            el.textContent = `${m}:${s}`;
            if (bar) bar.classList.toggle('fs-urgency-urgent', remaining <= 120);
            remaining--;
        };
        update();
        this._urgencyInterval = setInterval(update, 1000);
    },

    // ── Shipping estimate badge for step 1 ───────────────────────
    _showShippingEstimate(basePrice) {
        const costs = Object.values(SHIPPING_CONFIG.departments).map(d => d.cost);
        const minCost = Math.min(...costs);
        const maxCost = Math.max(...costs);
        const el = document.getElementById('qv-summary-ship');
        if (el && el.textContent.trim() === 'Pendiente') {
            el.innerHTML = `<span style="color:var(--text-secondary);font-size:0.8em;">desde $${minCost.toFixed(2)}</span>`;
            [2,3,4].forEach(n => {
                const e2 = document.getElementById('qv-summary-ship-' + n);
                if (e2) e2.innerHTML = `<span style="color:var(--text-secondary);font-size:0.8em;">desde $${minCost.toFixed(2)}</span>`;
            });
        }
    },

    // ── Save/restore checkout form data via localStorage ─────────
    _saveCheckoutData() {
        try {
            const d = {
                name:    document.getElementById('qv-name')?.value    || '',
                phone:   document.getElementById('qv-phone')?.value   || '',
                dept:    document.getElementById('qv-dept')?.value    || '',
                muni:    document.getElementById('qv-muni')?.value    || '',
                address: document.getElementById('qv-address')?.value || '',
                size:    document.getElementById('qv-size')?.value    || '',
                color:   document.getElementById('qv-color')?.value   || '',
                ts: Date.now()
            };
            localStorage.setItem('fs_checkout_draft', JSON.stringify(d));
        } catch(e) {}
    },

    _restoreCheckoutData(productId) {
        try {
            const raw = localStorage.getItem('fs_checkout_draft');
            if (!raw) return;
            const d = JSON.parse(raw);
            // Only restore if saved less than 2 hours ago
            if (!d.ts || Date.now() - d.ts > 2 * 60 * 60 * 1000) return;

            if (d.name)  { const el = document.getElementById('qv-name');    if (el) el.value = d.name; }
            if (d.phone) { const el = document.getElementById('qv-phone');   if (el) el.value = d.phone; }

            // Show restore notice
            const nameEl = document.getElementById('qv-name');
            if (nameEl && d.name) {
                const notice = document.createElement('div');
                notice.className = 'fs-restore-notice';
                notice.innerHTML = '<i class="ph ph-clock-clockwise"></i> Datos recuperados de tu visita anterior. <button onclick="App._clearCheckoutDraft(this)">Limpiar</button>';
                nameEl.closest('.col-12')?.insertBefore(notice, nameEl.closest('.mt-3'));
            }
        } catch(e) {}
    },

    _clearCheckoutDraft(btn) {
        try { localStorage.removeItem('fs_checkout_draft'); } catch(e) {}
        btn?.closest('.fs-restore-notice')?.remove();
        ['qv-name','qv-phone'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
    },
    updatePriceDisplay(basePrice) {
        const qty = parseInt(document.getElementById('qv-qty')?.value) || 1;
        // Allow calling with null to re-use last known price
        if (basePrice === null || basePrice === undefined) {
            const priceEl = document.getElementById('qv-price-display');
            if (!priceEl) return;
            basePrice = parseFloat(priceEl.dataset.basePrice) || 0;
        }
        if (!basePrice || basePrice <= 0) return; // guard against uninitialized state
        const subtotal = basePrice * qty;
        const el = document.getElementById('qv-price-display');
        if (!el) { return; }
        el.dataset.basePrice = basePrice; // cache for re-render on muni change

        const dc = this._activeDiscount;
        const discSaved = dc ? parseFloat((subtotal * (parseFloat(dc.percentage) || 0) / 100).toFixed(2)) : 0;
        const afterDisc = subtotal - discSaved;
        const shipping = this._getQVShippingCost();
        const shipCost = shipping ? (shipping.cost || 0) : 0;
        const grandTotal = afterDisc + shipCost;

        const discPart = dc
            ? `<span style="text-decoration:line-through;color:var(--text-secondary);font-size:1.1rem;">$${subtotal.toFixed(2)}</span>&nbsp;`
            : '';
        const shipPart = shipping
            ? (shipCost === 0
                ? '<span style="color:#00CC66;font-size:0.78rem;font-weight:700;"> + Envío GRATIS 🎉</span>'
                : `<span style="color:var(--text-secondary);font-size:0.78rem;font-weight:400;"> + $${shipCost.toFixed(2)} envío</span>`)
            : '<span style="color:var(--text-secondary);font-size:0.75rem;font-weight:400;"> (selecciona ubicación)</span>';
        const dcBadge = dc
            ? `&nbsp;<span style="background:#00CC66;color:#000;font-size:0.72rem;padding:0.2rem 0.5rem;border-radius:4px;font-weight:900;">-${dc.percentage}%</span>`
            : '';

        el.innerHTML = `${discPart}<span style="color:${dc ? '#00CC66' : '#fff'};">$${grandTotal.toFixed(2)}</span>${dcBadge}${shipPart}`;

        // ── Update the single shared summary ─────────────────────────
        const subHtml  = dc
            ? `<span style="text-decoration:line-through;color:#777;font-size:0.85em;margin-right:5px;">$${subtotal.toFixed(2)}</span> $${afterDisc.toFixed(2)}`
            : `$${subtotal.toFixed(2)}`;
        const shipHtml = shipping
            ? (shipCost === 0 ? '<span style="color:#00CC66;">Gratis</span>' : `$${shipCost.toFixed(2)}`)
            : '<span style="color:var(--text-secondary);">Pendiente</span>';
        const totalTxt = `$${grandTotal.toFixed(2)}`;

        const s1qty   = document.getElementById('qv-summary-qty');   if(s1qty)   s1qty.textContent  = qty;
        const s1sub   = document.getElementById('qv-summary-sub');   if(s1sub)   s1sub.innerHTML    = subHtml;
        const s1ship  = document.getElementById('qv-summary-ship');  if(s1ship)  s1ship.innerHTML   = shipHtml;
        const s1total = document.getElementById('qv-summary-total'); if(s1total) s1total.textContent = totalTxt;

        // Mobile toggle price
        const toggleTotal = document.getElementById('qv-toggle-price-val');
        if(toggleTotal) toggleTotal.textContent = totalTxt;

        // Also update mobile collapsible clone if open
        this._syncMobileSummary();
    },

    // ── Sync mobile collapsible summary clone ────────────────────
    _syncMobileSummary() {
        const src  = document.getElementById('wiz-summary-col');
        const dest = document.getElementById('ch-sum-mobile');
        if (!src || !dest) return;
        dest.innerHTML = src.querySelector('.ch-summary-toggle-wrap')?.innerHTML || '';
    },

    // ── WIZARD CHECKOUT LOGIC ─────────────────────────────────────────
    nextWizardStep(currentStep) {
        // Revalidación temprana en tiempo real
        const pId = parseInt(document.getElementById('qv-submit-btn')?.dataset.pid);
        const p = pId ? this.data.products.find(x => x.id == pId) : null;
        const stock = p ? (parseInt(p.stock) || 0) : 0;

        if (stock <= 0 && currentStep < 4) {
            this.showSoldOutUX(pId);
            return;
        }

        const setErr = (id, txt) => {
            const el = document.getElementById(id);
            if (el) {
                el.innerText = txt;
                el.style.display = txt ? 'block' : 'none';
                const inputId = id.replace('-err', '').replace('-error', '');
                const inputEl = document.getElementById(inputId);
                if (inputEl) {
                    if (inputId === 'qv-phone') {
                        const wrap = inputEl.closest('.phone-input-wrap');
                        if (wrap) wrap.classList.toggle('input-error', !!txt);
                    } else {
                        inputEl.classList.toggle('input-error', !!txt);
                    }
                }
            }
        };

        let valid = true;
        if (currentStep === 1) {
            setErr('qv-name-err', ''); setErr('qv-phone-error', '');
            
            // Check color (tu elección is in step 1)
            const colorChips = document.querySelectorAll('#qv-color-chips .color-chip:not(.color-chip--fixed)');
            if (colorChips.length > 0) {
                const colorVal = (document.getElementById('qv-color')?.value || '').trim();
                if (!colorVal) {
                    const colorBlock = document.querySelector('.qv-color-block');
                    if (colorBlock) {
                        colorBlock.style.outline = '1.5px solid rgba(255,80,80,0.6)';
                        colorBlock.style.boxShadow = '0 0 0 3px rgba(255,50,50,0.15)';
                        setTimeout(() => { if (colorBlock) { colorBlock.style.outline = ''; colorBlock.style.boxShadow = ''; } }, 2500);
                        colorBlock.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                    valid = false;
                }
            }

            const name = (document.getElementById('qv-name')?.value || '').trim();
            if (!name) { setErr('qv-name-err', 'Ingresa tu nombre completo.'); valid = false; }
            
            const phone = (document.getElementById('qv-phone')?.value || '').trim();
            const phoneClean = phone.replace(/[\s\-\(\)]/g, '');
            if (!phone || !/^\d{8}$/.test(phoneClean)) { setErr('qv-phone-error', 'Debe tener 8 dígitos. Ej: 7123-4567'); valid = false; }
        } else if (currentStep === 2) {
            setErr('qv-dept-err', ''); setErr('qv-muni-err', ''); setErr('qv-address-err', '');
            const dept = (document.getElementById('qv-dept')?.value || '').trim();
            const muni = (document.getElementById('qv-muni')?.value || '').trim();
            const address = (document.getElementById('qv-address')?.value || '').trim();
            if (!dept) { setErr('qv-dept-err', 'Selecciona tu departamento.'); valid = false; }
            if (!muni) { setErr('qv-muni-err', 'Selecciona tu municipio.'); valid = false; }
            if (!address) { setErr('qv-address-err', 'Ingresa tu dirección exacta.'); valid = false; }
        } else if (currentStep === 3) {
            const qty = parseInt(document.getElementById('qv-qty')?.value) || 0;
            if (qty < 1) { 
                FSModal.warning('Cantidad inválida', 'La cantidad debe ser al menos 1.'); 
                valid = false; 
            } else if (qty > stock) {
                FSModal.warning('Stock Limitado', `Lo sentimos, alguien acaba de comprar. Solo nos quedan ${stock} unidades disponibles.`);
                document.getElementById('qv-qty').value = stock;
                this.updatePriceDisplay(p.price);
                valid = false;
            }

            // Populate step 4 summary
            if(valid) {
                const name = document.getElementById('qv-name')?.value || '';
                const phone = document.getElementById('qv-phone')?.value || '';
                const dept = document.getElementById('qv-dept')?.value || '';
                const muni = document.getElementById('qv-muni')?.value || '';
                const address = document.getElementById('qv-address')?.value || '';
                const size = document.getElementById('qv-size')?.value || '';
                
                if(document.getElementById('wiz-rev-name')) document.getElementById('wiz-rev-name').textContent = name;
                if(document.getElementById('wiz-rev-phone')) document.getElementById('wiz-rev-phone').textContent = phone;
                if(document.getElementById('wiz-rev-address')) document.getElementById('wiz-rev-address').textContent = `${address}, ${muni}, ${dept}`;
                if(document.getElementById('wiz-rev-size')) document.getElementById('wiz-rev-size').textContent = size;
            }
        }

        if (!valid) return;

        this._goToWizardStep(currentStep + 1);
    },

    prevWizardStep(currentStep) {
        this._goToWizardStep(currentStep - 1);
    },

    _goToWizardStep(stepNum) {
        // ── 1. Update progress dots — active = current, done = past ──
        const stepLabels = ['Datos','Dirección','Pedido','Confirmar'];
        document.querySelectorAll('.ch-step').forEach((el, idx) => {
            const s = idx + 1;
            el.classList.toggle('active', s === stepNum);
            el.classList.toggle('done',   s < stepNum);
            el.toggleAttribute('aria-current', s === stepNum);
        });
        const pb = document.getElementById('checkout-progress');
        if (pb) {
            pb.setAttribute('aria-valuenow', stepNum);
            pb.setAttribute('aria-label', `Paso ${stepNum} de 4: ${stepLabels[stepNum-1]}`);
        }

        // ── 2. Slide the stage ────────────────────────────────
        const stage = document.getElementById('wiz-stage'); if (stage) {
            const offset = (stepNum - 1) * -25; // 25% per panel (stage is 400% wide)
            stage.style.transform = `translateX(${offset}%)`;
        }

        // ── 3. Scroll wrapper to top ──────────────────────────
        const wrapper = document.querySelector('#quick-view-modal .checkout-wrapper');
        if (wrapper) wrapper.scrollTo({ top: 0, behavior: 'smooth' });

        // ── 3b. Panel enter animation ─────────────────────────
        const panel = document.getElementById('wiz-panel-' + stepNum);
        if (panel) {
            panel.classList.remove('entering');
            void panel.offsetWidth; // force reflow
            panel.classList.add('entering');
        }

        // ── 4. Sync product meta (size + color) in the single summary ──
        const size  = document.getElementById('qv-size')?.value  || '';
        const color = document.getElementById('qv-color')?.value || '';
        if (size || color) {
            const metaTxt = [size, color].filter(Boolean).join(' · ');
            const el = document.getElementById('qv-summary-meta');
            if (el) el.textContent = metaTxt;
        }

        // ── 5. Sync mobile summary clone ─────────────────────────
        this._syncMobileSummary();
    },

    // ── CÓDIGO DE DESCUENTO ───────────────────────────────────────
    applyDiscount(basePrice) {
        const code = (document.getElementById('qv-discount-code')?.value || '').trim().toUpperCase();
        const msgEl = document.getElementById('qv-discount-msg');
        const input = document.getElementById('qv-discount-code');
        if (!msgEl) return;

        const showMsg = (txt, type) => {
            // type: 'success' | 'error' | 'warning'
            msgEl.className = `discount-msg-box discount-msg--${type} discount-msg--visible`;
            msgEl.innerHTML = txt;
            // Animar el input según resultado
            if (input) {
                input.classList.remove('discount-input--success', 'discount-input--error');
                if (type !== 'warning') input.classList.add(`discount-input--${type}`);
            }
        };

        if (!code) { showMsg('<i class="ph ph-warning"></i> Ingresa un código de descuento.', 'warning'); return; }

        const codes = this.data.discountCodes || [];
        const dc = codes.find(c => c.code.toUpperCase() === code);

        if (!dc) { this._activeDiscount = null; showMsg('<i class="ph ph-x-circle"></i> Código inválido o no existe.', 'error'); this.updatePriceDisplay(basePrice); return; }
        if (!dc.active) { this._activeDiscount = null; showMsg('<i class="ph ph-x-circle"></i> Este código está desactivado.', 'error'); this.updatePriceDisplay(basePrice); return; }
        if (dc.expiresAt && new Date(dc.expiresAt + 'T23:59:59') < new Date()) {
            this._activeDiscount = null; showMsg('<i class="ph ph-clock"></i> Este código ha expirado.', 'error'); this.updatePriceDisplay(basePrice); return;
        }
        if (dc.maxUses > 0 && (dc.usedCount || 0) >= dc.maxUses) {
            this._activeDiscount = null; showMsg('<i class="ph ph-lock"></i> Límite de usos alcanzado.', 'error'); this.updatePriceDisplay(basePrice); return;
        }

        this._activeDiscount = dc;
        const campaignNote = dc.campaign ? `<span class="discount-campaign">${dc.campaign}</span>` : '';
        showMsg(`<i class="ph ph-check-circle"></i> <strong>¡${dc.percentage}% OFF aplicado!</strong>${campaignNote}`, 'success');
        this.updatePriceDisplay(basePrice);
    },

    // ── Handlers de selects de ubicación ─────────────────────────
    onDeptChange() {
        const dept = document.getElementById('qv-dept')?.value || '';
        const muniSel = document.getElementById('qv-muni');
        if (!muniSel) return;

        if (!dept) {
            muniSel.innerHTML = '<option value="">— Primero selecciona departamento —</option>';
            muniSel.disabled = true;
            muniSel.style.opacity = '0.5';
            muniSel.style.color = '#888';
            this._hideShippingMsg();
            return;
        }

        muniSel.innerHTML = ShippingCalc.muniOptionsHtml(dept);
        muniSel.disabled = false;
        muniSel.style.opacity = '1';
        muniSel.style.color = '#fff';
        this._hideShippingMsg();
    },

    onMuniChange() {
        const dept = document.getElementById('qv-dept')?.value || '';
        const muni = document.getElementById('qv-muni')?.value || '';
        if (!muni) { this._hideShippingMsg(); return; }
        this._showShippingCostMsg(dept, muni);
        this.updatePriceDisplay(null); // refresh price display with shipping
    },

    _showShippingCostMsg(dept, muni) {
        const msgEl = document.getElementById('qv-shipping-msg');
        if (!msgEl) return;
        const { cost, isFree, zone } = ShippingCalc.calculate(muni, dept);
        msgEl.style.display = 'block';
        if (isFree) {
            Object.assign(msgEl.style, { background: 'rgba(0,204,102,0.12)', color: '#00CC66', border: '1px solid rgba(0,204,102,0.3)' });
            msgEl.innerHTML = '<i class="ph-fill ph-gift"></i> ¡Envío <strong>GRATIS</strong> a tu municipio! 🎉';
        } else {
            const zoneColors = { 'Cercana': '#66CCFF', 'Media': '#FFCC00', 'Lejana': '#FF9933' };
            const col = zoneColors[zone] || '#FFCC00';
            Object.assign(msgEl.style, { background: `rgba(255,204,0,0.08)`, color: col, border: `1px solid rgba(255,204,0,0.2)` });
            msgEl.innerHTML = `<i class="ph ph-truck"></i> Envío a <strong>${muni}, ${dept}</strong>: <strong>$${cost.toFixed(2)}</strong> <span style="opacity:0.7;font-size:0.78rem;">(Zona ${zone})</span>`;
        }
    },

    _hideShippingMsg() {
        const el = document.getElementById('qv-shipping-msg');
        if (el) el.style.display = 'none';
    },

    // Legado: mantenido por compatibilidad
    checkFreeShipping(address) {
        const msgEl = document.getElementById('qv-shipping-msg');
        if (!msgEl || address.trim().length < 5) { if (msgEl) msgEl.style.display = 'none'; return; }
        const isFree = SHIPPING_CONFIG.freeShippingMunicipalities.some(d => address.toLowerCase().includes(d));
        msgEl.style.display = 'block';
        if (isFree) {
            Object.assign(msgEl.style, { background: 'rgba(0,204,102,0.12)', color: '#00CC66', border: '1px solid rgba(0,204,102,0.3)' });
            msgEl.innerHTML = '<i class="ph-fill ph-gift"></i> ¡Tu envío es totalmente <strong>GRATIS</strong>!';
        } else {
            Object.assign(msgEl.style, { background: 'rgba(255,204,0,0.1)', color: '#FFCC00', border: '1px solid rgba(255,204,0,0.3)' });
            msgEl.innerHTML = '<i class="ph ph-info"></i> El costo de envío se coordinará al confirmar.';
        }
    },

    /** Obtener costo de envío actual desde los selects del QV */
    _getQVShippingCost() {
        const dept = document.getElementById('qv-dept')?.value || '';
        const muni = document.getElementById('qv-muni')?.value || '';
        if (!dept || !muni) return null; // no calculado aún
        return ShippingCalc.calculate(muni, dept);
    },

    /** Auto-formato y validación en tiempo real del teléfono */
    _formatPhone(input) {
        let val = input.value.replace(/\D/g, '').slice(0, 8);
        if (val.length > 4) val = val.slice(0, 4) + '-' + val.slice(4);
        input.value = val;

        const check = document.getElementById('qv-phone-check');
        const errEl = document.getElementById('qv-phone-error');
        const wrap = input.closest('.phone-input-wrap');
        const digits = val.replace(/\D/g, '');
        const valid = /^\d{8}$/.test(digits);

        if (check) {
            check.textContent = digits.length === 0 ? '' : valid ? '✔' : '✗';
            check.className = 'phone-check' + (valid ? ' valid' : (digits.length > 0 ? ' error' : ''));
        }
        if (wrap) {
            wrap.classList.toggle('phone-valid', valid);
            wrap.classList.toggle('phone-error-state', digits.length > 0 && !valid);
        }
        if (errEl && digits.length > 0) {
            errEl.style.display = 'none';
        }
        // Auto-save draft
        this._saveCheckoutData();
    },

    /** Obtener color seleccionado: desde input hidden confirmado */
    _getSelectedColor() {
        const hidden = document.getElementById('qv-color');
        return hidden?.value?.trim() || '';
    },

    // ── VALIDACIÓN SIN alert() ────────────────────────────────────
    validateOrderForm() {
        const name = (document.getElementById('qv-name')?.value || '').trim();
        const phone = (document.getElementById('qv-phone')?.value || '').trim();
        const dept = (document.getElementById('qv-dept')?.value || '').trim();
        const muni = (document.getElementById('qv-muni')?.value || '').trim();
        const address = (document.getElementById('qv-address')?.value || '').trim();
        const qty = parseInt(document.getElementById('qv-qty')?.value) || 0;

        const setErr = (id, txt) => {
            const el = document.getElementById(id);
            if (el) {
                el.innerText = txt;
                el.style.display = txt ? 'block' : 'none';
                
                // Add visual error state to input
                const inputId = id.replace('-err', '').replace('-error', '');
                const inputEl = document.getElementById(inputId);
                if (inputEl) {
                    if (inputId === 'qv-phone') {
                        const wrap = inputEl.closest('.phone-input-wrap');
                        if (wrap) wrap.classList.toggle('input-error', !!txt);
                    } else {
                        inputEl.classList.toggle('input-error', !!txt);
                    }
                }
            }
        };
        setErr('qv-name-err', '');
        setErr('qv-phone-error', '');
        setErr('qv-dept-err', '');
        setErr('qv-muni-err', '');
        setErr('qv-address-err', '');

        let valid = true;
        if (!name) { setErr('qv-name-err', 'Ingresa tu nombre completo.'); valid = false; }

        const phoneClean = phone.replace(/[\s\-\(\)]/g, '');
        if (!phone || !/^\d{8}$/.test(phoneClean)) { setErr('qv-phone-error', 'Debe tener 8 dígitos. Ej: 7123-4567'); valid = false; }

        if (!dept) { setErr('qv-dept-err', 'Selecciona tu departamento.'); valid = false; }
        if (!muni) { setErr('qv-muni-err', 'Selecciona tu municipio.'); valid = false; }
        if (!address) { setErr('qv-address-err', 'Ingresa tu dirección exacta.'); valid = false; }
        if (qty < 1) { FSModal.warning('Cantidad inválida', 'La cantidad debe ser al menos 1.'); valid = false; }

        // Color: verificar si el usuario eligió uno (hay chips disponibles)
        const colorChips = document.querySelectorAll('#qv-color-chips .color-chip:not(.color-chip--fixed)');
        if (colorChips.length > 0) {
            const colorVal = (document.getElementById('qv-color')?.value || '').trim();
            if (!colorVal) {
                // Resaltar visualmente el bloque de color con error
                const colorBlock = document.querySelector('.qv-color-block');
                const hint = document.getElementById('qv-color-hint');
                const colorErrEl = document.getElementById('qv-color-err');
                if (colorBlock) {
                    colorBlock.style.outline = '1.5px solid rgba(255,80,80,0.6)';
                    colorBlock.style.boxShadow = '0 0 0 3px rgba(255,50,50,0.15)';
                    setTimeout(() => {
                        if (colorBlock) { colorBlock.style.outline = ''; colorBlock.style.boxShadow = ''; }
                    }, 2500);
                }
                if (hint) {
                    hint.textContent = '← elige un color';
                    hint.style.color = '#FF5555';
                    hint.style.fontWeight = '900';
                    hint.style.fontStyle = 'normal';
                    setTimeout(() => {
                        if (hint && !document.getElementById('qv-color')?.value) {
                            hint.textContent = '— elige uno';
                            hint.style.color = '';
                            hint.style.fontWeight = '';
                            hint.style.fontStyle = '';
                        }
                    }, 2500);
                }
                if (colorErrEl) {
                    colorErrEl.textContent = 'Selecciona un color para continuar.';
                    colorErrEl.style.display = 'block';
                    setTimeout(() => {
                        if (colorErrEl && !document.getElementById('qv-color')?.value) {
                            colorErrEl.style.display = 'none';
                        }
                    }, 3000);
                }
                // Scroll al bloque de color para que el usuario lo vea
                if (colorBlock) colorBlock.scrollIntoView({ behavior: 'smooth', block: 'center' });
                valid = false;
            }
        }

        if (!valid) return false;

        // Construir dirección completa con dept y municipio
        const fullAddress = `${address}, ${muni}, ${dept}`;
        const shipping = ShippingCalc.calculate(muni, dept);

        return { name, phone: phoneClean, address: fullAddress, dept, muni, qty, shipping };
    },

    // ── PROCESAR PEDIDO ───────────────────────────────────────────
    async processOrderData(productId, buyer, qty, size, color, phone, address, notes, shipping = null) {
        if (this._isSubmitting) return false;   // Evitar doble envío
        this._isSubmitting = true;
        const p = this.data.products.find(x => x.id == productId);
        if (!p) { this._isSubmitting = false; return false; }
        const stock = parseInt(p.stock) || 0;
        if (stock < qty) { FSModal.error('Stock insuficiente', `Solo quedan ${stock} unidades disponibles.`); this._isSubmitting = false; return false; }

        const baseTotal = p.price * qty;
        const discountPct = this._activeDiscount?.percentage || 0;
        const discountSaved = parseFloat((baseTotal * discountPct / 100).toFixed(2));
        const shippingCost = shipping ? shipping.cost : 0;
        const finalTotal = parseFloat((baseTotal - discountSaved + shippingCost).toFixed(2));

        const newOrder = {
            id: Math.floor(Math.random() * 9000000) + 1000000,
            customer: buyer, phone: phone || '', address: address || '', notes: notes || '',
            productId: p.id, items: p.name, size, color, quantity: qty,
            date: new Date().toISOString().split('T')[0], status: 'Pendiente',
            total: finalTotal,
            shippingCost: shippingCost,
            shippingZone: shipping?.zone || '',
            discountCode: this._activeDiscount?.code || null,
            discountPct: discountPct,
            discountSaved: discountSaved
        };

        try {
            const res = await fetch('api/order.php', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': this._csrfToken || '' }, body: JSON.stringify(newOrder) });
            const data = await res.json();
            if (data.success) {
                // Use server-confirmed orderId (source of truth)
                const confirmedId = data.orderId || newOrder.id;
                newOrder.id = confirmedId;
                p.stock = Math.max(0, stock - qty);
                this.data.orders.push(newOrder);
                if (this._activeDiscount) {
                    const dc = this.data.discountCodes.find(c => c.code === this._activeDiscount.code);
                    if (dc) dc.usedCount = (dc.usedCount || 0) + 1;
                }
                this.calculateTrending(); this.renderTrending(); this.renderProducts();
                return confirmedId;
            } else { FSModal.error('Error del servidor', data.message || 'Intenta de nuevo.'); return false; }
        } catch (e) { console.error(e); FSModal.error('Error de conexión', 'Verifica tu internet e intenta de nuevo.'); return false; }
        finally { this._isSubmitting = false; }   // siempre libera el lock
    },

    // ── RASTREADOR DE PEDIDO ─────────────────────────────────────
    // ── RASTREADOR CONFIG ─────────────────────────────────────────
    _trackerInterval: null,
    _trackerCode: null,
    _trackerPrevStatus: null,
    _isSubmitting: false,   // Guard anti doble-envío

    _STATUS_COLORS: { 'Pendiente': '#FFCC00', 'Preparando': '#FF8C00', 'Enviado': '#00AAFF', 'Entregado': '#00CC66', 'Cancelado': '#FF3333' },
    _STATUS_ICONS: { 'Pendiente': '\u23F3', 'Preparando': '\u{1F4E6}', 'Enviado': '\u{1F69A}', 'Entregado': '\u2705', 'Cancelado': '\u274C' },
    _STATUS_DESCS: {
        'Pendiente': 'Tu pedido fue recibido y está en espera.',
        'Preparando': 'Estamos preparando tu pedido.',
        'Enviado': '¡En camino! Pronto llegará a tus manos.',
        'Entregado': '¡Pedido entregado! Gracias por tu compra.',
        'Cancelado': 'Este pedido fue cancelado.'
    },

    // ── Fetch fresh order data from server ────────────────────────
    async _fetchOrderFromServer(code) {
        try {
            // FIX #6: solo necesitamos orders para el tracker
            const res = await fetch('api/database.php?fields=orders');
            if (!res.ok) return null;
            const json = await res.json();
            if (json.success && json.data.orders) {
                this.data.orders = json.data.orders; // update local cache
                return json.data.orders.find(o => String(o.id) === String(code)) || null;
            }
        } catch (e) { }
        return null;
    },

    // ── Build and inject tracker result HTML ──────────────────────
    _renderTrackerResult(order, justChanged) {
        const result = document.getElementById('order-tracker-result');
        if (!result) return;

        const st = order.status || 'Pendiente';
        const color = this._STATUS_COLORS[st] || '#888';
        const icon = this._STATUS_ICONS[st] || '📦';
        const desc = this._STATUS_DESCS[st] || '';
        const steps = ['Pendiente', 'Preparando', 'Enviado', 'Entregado'];
        const stepIdx = steps.indexOf(st);
        const now = new Date().toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit' });

        const stepsHtml = st !== 'Cancelado' ? steps.map((s, i) => {
            const done = i < stepIdx;
            const curr = s === st;
            const dotStyle = done ? 'background:#1a2a1a;border-color:#00CC66;' :
                curr ? 'border-color:' + color + ';background:rgba(0,0,0,0.3);box-shadow:0 0 0 3px ' + color + '33;' :
                    'opacity:0.3;';
            const txtStyle = done ? 'color:#00CC66;' : curr ? 'color:#fff;' : 'color:#444;';
            const dot = done
                ? '<i class="ph-fill ph-check" style="color:#00CC66;font-size:0.9rem;"></i>'
                : '<span style="font-size:0.85rem;">' + this._STATUS_ICONS[s] + '</span>';
            const line = i < steps.length - 1
                ? '<div class="tr-step-line" style="background:' + (done ? '#00CC663a' : 'var(--border-color)') + ';"></div>'
                : '';
            return '<div class="tr-step"><div class="tr-step-dot" style="' + dotStyle + '">' + dot + '</div>'
                + line + '<span class="tr-step-lbl" style="' + txtStyle + '">' + s + '</span></div>';
        }).join('') : '<span style="color:#FF3333;font-size:0.85rem;font-weight:700;">❌ Pedido Cancelado</span>';

        const changeBanner = justChanged
            ? '<div class="tr-status-changed"><i class="ph-fill ph-bell-ringing"></i> ¡El estado de tu pedido ha cambiado!</div>'
            : '';

        result.style.display = 'block';
        result.innerHTML =
            '<div class="tracker-result-card' + (justChanged ? ' tr-highlight' : '') + '">' +
            changeBanner +
            '<div class="tr-header">' +
            '<div class="tr-id">#' + order.id + '</div>' +
            '<div class="tr-badge" style="color:' + color + ';background:' + color + '18;border-color:' + color + ';">' +
            icon + ' ' + st +
            '</div>' +
            '<div class="tr-live-dot" title="Actualizando en tiempo real"><span></span> En vivo</div>' +
            '</div>' +
            '<p class="tr-desc">' + desc + '</p>' +
            '<div class="tr-steps">' + stepsHtml + '</div>' +
            '<div class="tr-meta">' +
            '<span><i class="ph ph-user"></i> ' + (order.customer || '—') + '</span>' +
            '<span><i class="ph ph-t-shirt"></i> ' + (order.items || '—') + '</span>' +
            '<span><i class="ph ph-calendar"></i> ' + (order.date || '—') + '</span>' +
            '<span><i class="ph ph-currency-dollar"></i> $' + (order.total || '0') + '</span>' +
            '</div>' +
            '<div class="tr-footer-row">' +
            '<a href="estado_pedido.php?id=' + order.id + '" target="_blank" rel="noopener noreferrer" class="tr-detail-link">' +
            '<i class="ph ph-arrow-square-out"></i> Ver detalle completo' +
            '</a>' +
            '<span class="tr-last-update"><i class="ph ph-clock"></i> Actualizado: ' + now + '</span>' +
            '</div>' +
            '</div>';
    },

    // ── Stop polling when user clears / changes input ─────────────
    _stopTrackerPolling() {
        if (this._trackerInterval) {
            clearInterval(this._trackerInterval);
            this._trackerInterval = null;
        }
        this._trackerCode = null;
        this._trackerPrevStatus = null;
    },

    // ── Start live polling for a tracked order ────────────────────
    _startTrackerPolling(code) {
        this._stopTrackerPolling(); // clear any previous
        this._trackerCode = code;

        this._trackerInterval = setInterval(async () => {
            // Stop if user changed the input
            const input = document.getElementById('tracker-input');
            if (!input || input.value.trim() !== String(code)) {
                this._stopTrackerPolling();
                return;
            }
            const order = await this._fetchOrderFromServer(code);
            if (!order) return;

            const changed = this._trackerPrevStatus && order.status !== this._trackerPrevStatus;
            this._trackerPrevStatus = order.status;
            this._renderTrackerResult(order, changed);
        }, 10000); // every 10 seconds
    },

    // ── Public: called by button / Enter ─────────────────────────
    async trackOrder() {
        const input = document.getElementById('tracker-input');
        const result = document.getElementById('order-tracker-result');
        if (!input || !result) return;

        const code = input.value.trim();
        if (!code || code.length < 4) {
            input.classList.add('tracker-input-error');
            setTimeout(() => input.classList.remove('tracker-input-error'), 600);
            return;
        }

        // Show loading state
        result.style.display = 'block';
        result.innerHTML = '<div class="tracker-result-card tracker-loading">' +
            '<div class="tr-spinner"></div><span>Buscando tu pedido...</span>' +
            '</div>';

        // Always fetch fresh data from server on manual search
        const order = await this._fetchOrderFromServer(code);

        if (!order) {
            this._stopTrackerPolling();
            result.innerHTML = '<div class="tracker-result-card tracker-not-found">' +
                '<i class="ph ph-magnifying-glass"></i>' +
                '<div><strong>No encontrado</strong><span>No hay pedido con el código #' + code + '. Verifica el número.</span></div>' +
                '</div>';
            return;
        }

        this._trackerPrevStatus = order.status;
        this._renderTrackerResult(order, false);
        result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

        // Start live polling
        this._startTrackerPolling(code);
    },

    // ══════════════════════════════════════════════
    // CARRITO — PEDIDO MÚLTIPLE
    // ══════════════════════════════════════════════

    _saveCart() {
        try {
            localStorage.setItem('fs_cart', JSON.stringify(this._cart));
        } catch (e) {
            console.error('Error saving cart to localStorage', e);
        }
    },

    _loadCart() {
        try {
            const raw = localStorage.getItem('fs_cart');
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            console.error('Error loading cart from localStorage', e);
            return [];
        }
    },

    // ── Añadir ítem al carrito desde QV ──────────
    addToCart(productId) {
        const valid = this.validateOrderForm();
        if (!valid) return;
        const p = this.data.products.find(x => x.id == productId);
        if (!p) return;

        // Stock check
        const stock = parseInt(p.stock) || 0;
        if (stock <= 0) { this.showSoldOutUX(productId); return; }
        if (valid.qty > stock) {
            FSModal.warning('Stock limitado', 'Solo hay ' + stock + ' unidades disponibles.');
            return;
        }

        const size  = document.getElementById('qv-size')?.value  || '';
        const color = document.getElementById('qv-color')?.value || '';
        const notes = document.getElementById('qv-notes')?.value?.trim() || '';

        // Merge if same product+size+color already in cart
        const existing = this._cart.find(i =>
            i.productId === productId && i.size === size && i.color === color
        );
        if (existing) {
            existing.qty += valid.qty;
        } else {
            this._cart.push({
                productId, name: p.name, img: p.img || '',
                size, color, qty: valid.qty,
                unitPrice: p.price, notes,
                customer: valid.name, phone: valid.phone,
                address: valid.address, shipping: valid.shipping || null
            });
        }
        // Sync latest customer data across all items
        this._cart.forEach(i => {
            i.customer = valid.name; i.phone = valid.phone;
            i.address  = valid.address;
            i.shipping = valid.shipping || i.shipping;
        });
        this._saveCart();

        // Preserve discount across products
        const savedDiscount = this._activeDiscount;
        this._haptic([8]);
        this._updateCartBadge();
        this._closeQV();
        this._activeDiscount = savedDiscount;

        // Animate cart button
        const btn = document.getElementById('cart-btn');
        if (btn) {
            btn.classList.add('cart-btn-flash');
            setTimeout(() => btn.classList.remove('cart-btn-flash'), 600);
        }

        // Show toast — no modal, más fluido
        this._showCartToast(p.name, size, color, valid.qty);
    },

    // Toast de confirmación no-blocking
    _showCartToast(name, size, color, qty) {
        let toast = document.getElementById('fs-cart-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'fs-cart-toast';
            toast.style.cssText = [
                'position:fixed', 'bottom:80px', 'left:50%',
                'transform:translateX(-50%) translateY(16px)',
                'background:#111', 'border:1px solid rgba(0,204,102,0.3)',
                'border-radius:10px', 'padding:0.8rem 1.2rem',
                'display:flex', 'align-items:center', 'gap:0.8rem',
                'box-shadow:0 8px 32px rgba(0,0,0,0.7)',
                'z-index:9999', 'opacity:0',
                'transition:opacity 0.25s, transform 0.25s',
                'max-width:90vw', 'pointer-events:none',
                'font-family:var(--font-body,sans-serif)'
            ].join(';');
            document.body.appendChild(toast);
        }
        toast.innerHTML =
            '<i class="ph ph-check-circle" style="color:#00CC66;font-size:1.4rem;flex-shrink:0;"></i>' +
            '<div style="min-width:0;">' +
              '<div style="font-weight:700;font-size:0.85rem;color:var(--text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:260px;">' + name + '</div>' +
              '<div style="font-size:0.75rem;color:var(--text-secondary);">' + size + ' · ' + color + ' × ' + qty + ' — añadido al pedido</div>' +
            '</div>' +
            '<button onclick="App.openCart()" style="background:var(--accent-color,#e00);border:none;color:var(--text-color);border-radius:6px;padding:0.35rem 0.75rem;font-size:0.72rem;font-weight:800;cursor:pointer;white-space:nowrap;pointer-events:all;font-family:inherit;text-transform:uppercase;letter-spacing:0.5px;">Ver pedido</button>';

        toast.style.opacity = '1';
        toast.style.transform = 'translateX(-50%) translateY(0)';
        clearTimeout(toast._t);
        toast._t = setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(-50%) translateY(16px)';
        }, 3500);
    },

    // ── Update badge count ────────────────────────
    _updateCartBadge() {
        const total = this._cart.reduce((s, i) => s + i.qty, 0);
        const btn   = document.getElementById('cart-btn');
        const badge = document.getElementById('cart-badge');
        if (btn) {
            btn.classList.toggle('has-items', total > 0);
        }
        if (badge) {
            badge.textContent = total > 0 ? total : '';
            badge.style.display = total > 0 ? 'flex' : 'none';
        }
        // Sincronizar FAB móvil
        const fabBadge = document.getElementById('fab-badge');
        if (fabBadge) {
            fabBadge.textContent = total > 0 ? total : '';
            fabBadge.classList.toggle('visible', total > 0);
        }
        // Sincronizar Bottom Tab Bar móvil
        const bottomBadge = document.getElementById('bottom-cart-badge');
        if (bottomBadge) {
            bottomBadge.textContent = total > 0 ? total : '';
            bottomBadge.style.display = total > 0 ? 'flex' : 'none';
        }
    },

    // ── Open cart panel ───────────────────────────
    openCart() {
        const modal = document.getElementById('cart-modal');
        if (!modal) return;
        modal.classList.remove('hidden');
        this._lockBodyScroll();
        this._renderCart();
        setTimeout(() => this._trapFocus(modal), 50);
    },

    closeCart() {
        const modal = document.getElementById('cart-modal');
        if (modal) modal.classList.add('hidden');
        this._releaseBodyScroll();
        this._releaseFocus();
    },

    // ── Remove item from cart ─────────────────────
    removeCartItem(index) {
        this._cart.splice(index, 1);
        this._saveCart();
        this._updateCartBadge();
        this._renderCart();
        if (this._cart.length === 0) this.closeCart();
    },

    // ── Render cart panel contents ────────────────
    _renderCart() {
        const itemsEl = document.getElementById('cart-items');
        const checkoutEl = document.getElementById('cart-checkout');
        if (!itemsEl || !checkoutEl) return;

        if (this._cart.length === 0) {
            itemsEl.innerHTML = `<div style="text-align:center;color:var(--text-secondary);padding:3rem 1rem;"><i class="ph ph-package" style="font-size:3rem;opacity:0.2;display:block;margin-bottom:1rem;"></i><p>Tu pedido está vacío.<br>Añade productos desde el catálogo.</p></div>`;
            checkoutEl.innerHTML = '';
            return;
        }

        // ── Items list ──
        itemsEl.innerHTML = this._cart.map((item, idx) => `
            <div style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:10px;padding:0.9rem 1rem;display:flex;gap:0.9rem;align-items:flex-start;">
                <img src="${item.img}" style="width:60px;height:60px;object-fit:cover;border-radius:6px;border:1px solid var(--border-color);flex-shrink:0;" onerror="this.style.display='none'">
                <div style="flex:1;min-width:0;">
                    <div style="font-weight:700;font-size:0.9rem;color:var(--text-color);margin-bottom:0.2rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item.name}</div>
                    <div style="color:var(--text-secondary);font-size:0.8rem;">${item.size} · ${item.color} · x${item.qty}</div>
                    <div style="color:var(--text-color);font-weight:700;font-size:0.95rem;margin-top:0.3rem;">$${(item.unitPrice * item.qty).toFixed(2)}</div>
                </div>
                <button onclick="App.removeCartItem(${idx})" style="background:none;border:none;color:var(--text-secondary);cursor:pointer;padding:0.2rem;line-height:1;flex-shrink:0;font-size:1.1rem;" title="Eliminar"><i class="ph ph-x-circle"></i></button>
            </div>`
        ).join('');

        // ── Subtotal, shipping & discount ──
        const subtotal = this._cart.reduce((s, i) => s + i.unitPrice * i.qty, 0);
        const dc = this._activeDiscount;
        const discSaved = dc ? parseFloat((subtotal * (parseFloat(dc.percentage) || 0) / 100).toFixed(2)) : 0;
        const totalItems = this._cart.reduce((s, i) => s + i.qty, 0);
        const customer = this._cart[0]?.customer || '';
        const phone = this._cart[0]?.phone || '';
        const address = this._cart[0]?.address || '';
        const shipping = this._cart[0]?.shipping || null;
        const shipCost = shipping ? (shipping.cost || 0) : 0;
        const finalTotal = parseFloat((subtotal - discSaved + shipCost).toFixed(2));

        const totalsHtml = ShippingCalc.breakdownHtml(
            subtotal, shipCost, discSaved,
            dc?.code || null, dc?.percentage || 0
        );

        // Show shipping zone badge if set
        const shipZoneBadge = shipping && !shipping.isFree
            ? `<span style="font-size:0.72rem;background:rgba(255,204,0,0.12);color:#FFCC00;border:1px solid rgba(255,204,0,0.2);padding:0.1rem 0.4rem;border-radius:4px;margin-left:0.4rem;">${shipping.zone}</span>`
            : '';
        const shipLine = shipping
            ? `<div style="color:var(--text-secondary);font-size:0.76rem;margin-top:0.2rem;"><i class="ph ph-truck"></i> Envío a ${shipping.dept || '—'}${shipZoneBadge}</div>`
            : `<div style="color:var(--text-secondary);font-size:0.76rem;margin-top:0.2rem;"><i class="ph ph-warning"></i> <span style="color:#FF9933;">Agrega un producto para calcular envío</span></div>`;

        checkoutEl.innerHTML = `
            <div style="display:flex;flex-direction:column;gap:0.25rem;margin-bottom:1rem;padding:0.8rem 1rem;background:var(--bg-secondary);border:1px solid var(--border-subtle);border-radius:10px;">
                <div style="font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.5px;font-size:0.7rem;margin-bottom:0.4rem;">Resumen del pedido</div>
                <div style="display:flex;justify-content:space-between;color:var(--text-secondary);font-size:0.88rem;padding:0.2rem 0;">
                    <span>Artículos (${totalItems})</span><span>$${subtotal.toFixed(2)}</span>
                </div>
                ${totalsHtml}
            </div>
            <div style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:8px;padding:0.8rem 1rem;margin-bottom:0.8rem;font-size:0.82rem;">
                <div style="font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.5px;font-size:0.72rem;margin-bottom:0.4rem;"><i class="ph ph-user"></i> Datos de entrega</div>
                <div style="color:var(--text-secondary);">${customer || '—'} · ${phone || '—'}</div>
                <div style="color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${address || '—'}</div>
                ${shipLine}
                <small style="color:var(--text-secondary);font-size:0.72rem;">Datos del último producto añadido.</small>
            </div>
            <button id="cart-confirm-btn" onclick="App.confirmCartOrder()"
                style="width:100%;background:var(--accent-color);color:var(--text-color);border:none;padding:1rem;border-radius:8px;
                font-family:var(--font-heading);font-weight:900;font-size:0.95rem;text-transform:uppercase;
                letter-spacing:0.5px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:0.5rem;transition:background 0.2s;">
                <i class="ph ph-package"></i> Confirmar Pedido · $${finalTotal.toFixed(2)}
            </button>`;

        // Hover effect on confirm button
        const cb = document.getElementById('cart-confirm-btn');
        if (cb) {
            cb.onmouseenter = () => cb.style.background = '#CC0000';
            cb.onmouseleave = () => cb.style.background = 'var(--accent-color)';
        }
    },

    // ── Confirm and send entire cart as one order ─
    async confirmCartOrder() {
        if (this._cart.length === 0) {
            FSModal.warning('Pedido vacío', 'Añade al menos un producto antes de confirmar.');
            return;
        }
        const customer = this._cart[0]?.customer || '';
        const phone = this._cart[0]?.phone || '';
        const address = this._cart[0]?.address || '';
        const shipping = this._cart[0]?.shipping || null;
        if (!customer || !phone || !address) {
            FSModal.error('Datos incompletos', 'Abre un producto, completa tus datos de entrega y añádelo al pedido.');
            return;
        }

        const itemsSummary = this._cart.map(i =>
            '• ' + i.name + ' — ' + i.size + ' / ' + i.color + ' x' + i.qty
        ).join('\n');

        const subtotal = this._cart.reduce((s, i) => s + i.unitPrice * i.qty, 0);
        const dc = this._activeDiscount;
        const discSaved = dc ? parseFloat((subtotal * (parseFloat(dc.percentage) || 0) / 100).toFixed(2)) : 0;
        const shipCost = shipping ? (shipping.cost || 0) : 0;
        const finalTotal = parseFloat((subtotal - discSaved + shipCost).toFixed(2));
        const dcLine = dc ? '\nDescuento: -' + (dc.percentage || 0) + '% (código ' + dc.code + ')' : '';
        const shipLine = shipCost > 0 ? '\nEnvío (' + (shipping?.zone || '') + '): +$' + shipCost.toFixed(2) : '\nEnvío: GRATIS';

        const info = itemsSummary + '\n\nSubtotal: $' + subtotal.toFixed(2) + dcLine + shipLine + '\nTOTAL: $' + finalTotal.toFixed(2);

        FSModal.confirm('¿Confirmar Pedido Completo?', info, async () => {
            const orderId = await this._submitCartOrder(customer, phone, address, finalTotal, discSaved, dc, shipping, shipCost);
            if (orderId) {
                this.closeCart();
                this._cart = [];
                this._saveCart();
                this._activeDiscount = null;
                this._updateCartBadge();
                FSModal.orderCode(orderId, function () { window.location.href = 'index.html'; });
            }
        }, 'Confirmar', '#00CC66');
    },

    // ── Send cart order to backend ────────────────
    async _submitCartOrder(customer, phone, address, finalTotal, discSaved, dc, shipping = null, shipCost = 0) {
        if (this._isSubmitting) return false;   // Evitar doble envío
        this._isSubmitting = true;
        // Validate stock for each item first
        for (const item of this._cart) {
            const p = this.data.products.find(x => x.id === item.productId);
            if (!p) { this._isSubmitting = false; FSModal.error('Error', 'Producto no encontrado: ' + item.name); return false; }
            if ((parseInt(p.stock) || 0) < item.qty) {
                this._isSubmitting = false;
                FSModal.error('Stock insuficiente', p.name + ' solo tiene ' + p.stock + ' unidades disponibles.');
                return false;
            }
        }

        // Build items array for backend
        const itemsArr = this._cart.map(i => ({
            productId: i.productId, name: i.name, size: i.size,
            color: i.color, qty: i.qty, unitPrice: i.unitPrice
        }));

        const payload = {
            id: Math.floor(Math.random() * 9000000) + 1000000,
            customer: customer, phone: phone, address: address,
            notes: this._cart.map(i => i.notes).filter(Boolean).join(' | '),
            // Legacy single-product fields (first item) for compatibility
            productId: this._cart[0].productId,
            items: this._cart.map(i => i.name).join(', '),
            itemsArray: itemsArr,
            size: this._cart.map(i => i.size).join(', '),
            color: this._cart.map(i => i.color).join(', '),
            quantity: this._cart.reduce((s, i) => s + i.qty, 0),
            total: finalTotal,
            shippingCost: shipCost,
            shippingZone: shipping?.zone || '',
            discountCode: dc?.code || null,
            discountPct: dc?.percentage || 0,
            discountSaved: discSaved
        };

        try {
            const res = await fetch('api/order.php', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': this._csrfToken || '' }, body: JSON.stringify(payload) });
            const data = await res.json();
            if (data.success) {
                const confirmedId = data.orderId || payload.id;
                // Update local stock
                this._cart.forEach(item => {
                    const p = this.data.products.find(x => x.id === item.productId);
                    if (p) p.stock = Math.max(0, (parseInt(p.stock) || 0) - item.qty);
                });
                this.data.orders.push({ ...payload, id: confirmedId, status: 'Pendiente', date: new Date().toISOString().split('T')[0] });
                if (dc) {
                    const dco = this.data.discountCodes.find(c => c.code === dc.code);
                    if (dco) dco.usedCount = (dco.usedCount || 0) + 1;
                }
                this.calculateTrending(); this.renderTrending(); this.renderProducts();
                this._triggerPWAInstall();
                return confirmedId;
            } else { FSModal.error('Error del servidor', data.message || 'Intenta de nuevo.'); return false; }
        } catch (e) { console.error(e); FSModal.error('Error de conexión', 'Verifica tu internet.'); return false; }
        finally { this._isSubmitting = false; }   // siempre libera el lock
    },

    // ── Share a drop ──────────────────────────────
    shareProduct(productId) {
        const p = this.data.products.find(x => x.id == productId);
        if (!p) return;
        const url = window.location.origin + '/drop.php?id=' + productId;
        const title = p.name + ' — FakeStyle';
        const text = (p.description ? p.description.substring(0, 100) + '…' : 'Nuevo Drop de Streetwear Oversize') + ' $' + parseFloat(p.price).toFixed(2);

        // Use native Share API if available (mobile)
        if (navigator.share) {
            navigator.share({ title, text, url }).catch(() => { });
            return;
        }

        // Fallback: show share modal
        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem;backdrop-filter:blur(4px);';
        overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };

        const copyFn = (silent = false, btnEl = null) => {
            const fallback = () => {
                const ta = document.createElement('textarea');
                ta.value = url; ta.style.cssText = 'position:fixed;opacity:0;';
                document.body.appendChild(ta); ta.focus(); ta.select();
                try { document.execCommand('copy'); } catch (e) { }
                document.body.removeChild(ta);
            };
            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(url).catch(fallback);
            } else { fallback(); }
            if (!silent && btnEl) {
                const orig = btnEl.innerHTML;
                btnEl.innerHTML = '<i class="ph ph-check"></i> ¡Copiado!';
                btnEl.style.cssText += 'border-color:#00CC66!important;color:#00CC66!important;';
                setTimeout(() => { btnEl.innerHTML = orig; btnEl.style.borderColor = ''; btnEl.style.color = ''; }, 2500);
            }
        };

        overlay.innerHTML = `
        <div style="background:var(--modal-bg);border:1px solid var(--border-color);border-radius:16px;padding:1.5rem;max-width:400px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,0.8);">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.2rem;">
                <h3 style="font-family:'Outfit',sans-serif;font-size:1rem;font-weight:900;text-transform:uppercase;letter-spacing:1px;">
                    <i class="ph ph-share-network" style="color:var(--accent-color);margin-right:0.4rem;"></i>Compartir Drop
                </h3>
                <button id="share-close-btn" style="background:none;border:none;color:var(--text-secondary);cursor:pointer;font-size:1.4rem;line-height:1;transition:color 0.2s;" onmouseover="this.style.color='var(--text-color)'" onmouseout="this.style.color='var(--text-secondary)'"><i class="ph ph-x"></i></button>
            </div>
            <div style="display:flex;align-items:center;gap:0.8rem;background:var(--card-bg);border:1px solid var(--border-color);border-radius:10px;padding:0.8rem;margin-bottom:1.2rem;">
                <img src="${p.img || ''}" style="width:44px;height:44px;object-fit:cover;border-radius:6px;flex-shrink:0;" onerror="this.style.display='none'">
                <div>
                    <div style="font-size:0.85rem;font-weight:700;color:var(--text-secondary);">${p.name}</div>
                    <div style="font-size:0.78rem;color:var(--accent-color,#FF0000);font-weight:700;">$${parseFloat(p.price).toFixed(2)}</div>
                </div>
            </div>
            <!-- URL Bar -->
            <div style="display:flex;align-items:center;gap:0.5rem;background:var(--bg-secondary);border:1px solid var(--border-color);border-radius:8px;padding:0.5rem 0.7rem;margin-bottom:1rem;">
                <i class="ph ph-link" style="color:var(--text-secondary);flex-shrink:0;font-size:0.9rem;"></i>
                <span style="font-size:0.72rem;color:var(--text-secondary);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${url}</span>
                <button id="share-copy-url-btn" onclick="App._shareOverlayCopy(this)"
                    style="background:rgba(0,204,102,0.1);border:1px solid rgba(0,204,102,0.25);color:#00CC66;padding:0.25rem 0.6rem;border-radius:5px;font-size:0.72rem;font-weight:700;cursor:pointer;white-space:nowrap;font-family:inherit;transition:all 0.2s;">
                    <i class="ph ph-copy"></i> Copiar
                </button>
            </div>
            <div style="display:flex;flex-direction:column;gap:0.55rem;" id="share-btns-wrap">
                <!-- Facebook -->
                <button onclick="window.open('https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent('${url}'),'_blank','width=620,height=450')"
                    style="display:flex;align-items:center;gap:0.8rem;padding:0.75rem 1rem;background:rgba(24,119,242,0.1);border:1px solid rgba(24,119,242,0.3);border-radius:9px;color:#5898f5;font-size:0.88rem;font-weight:700;cursor:pointer;font-family:inherit;transition:all 0.2s;text-align:left;"
                    onmouseover="this.style.background='rgba(24,119,242,0.18)'" onmouseout="this.style.background='rgba(24,119,242,0.1)'">
                    <i class="ph ph-facebook-logo" style="font-size:1.3rem;flex-shrink:0;"></i>
                    <div><div>Compartir en Facebook</div><small style="font-weight:400;opacity:0.7;">Publica en tu muro o historia</small></div>
                </button>
                <!-- WhatsApp -->
                <button onclick="window.open('https://api.whatsapp.com/send?text='+encodeURIComponent('🔥 *${p.name}* — FakeStyle\\n$${parseFloat(p.price).toFixed(2)}\\n\\n'+decodeURIComponent('${encodeURIComponent(url)}')),'_blank')"
                    style="display:flex;align-items:center;gap:0.8rem;padding:0.75rem 1rem;background:rgba(37,211,102,0.1);border:1px solid rgba(37,211,102,0.3);border-radius:9px;color:#25D366;font-size:0.88rem;font-weight:700;cursor:pointer;font-family:inherit;transition:all 0.2s;text-align:left;"
                    onmouseover="this.style.background='rgba(37,211,102,0.18)'" onmouseout="this.style.background='rgba(37,211,102,0.1)'">
                    <i class="ph ph-whatsapp-logo" style="font-size:1.3rem;flex-shrink:0;"></i>
                    <div><div>Compartir por WhatsApp</div><small style="font-weight:400;opacity:0.7;">Envía a contactos o grupos</small></div>
                </button>
                <!-- Instagram -->
                <button id="share-ig-btn"
                    style="display:flex;align-items:center;gap:0.8rem;padding:0.75rem 1rem;background:rgba(225,48,108,0.1);border:1px solid rgba(225,48,108,0.3);border-radius:9px;color:#E1306C;font-size:0.88rem;font-weight:700;cursor:pointer;font-family:inherit;transition:all 0.2s;text-align:left;"
                    onmouseover="this.style.background='rgba(225,48,108,0.18)'" onmouseout="this.style.background='rgba(225,48,108,0.1)'"
                    onclick="App._shareOverlayCopy(this, true)">
                    <i class="ph ph-instagram-logo" style="font-size:1.3rem;flex-shrink:0;"></i>
                    <div><div>Copiar link para Instagram</div><small style="font-weight:400;opacity:0.7;">Pega el link en tu bio o historia</small></div>
                </button>
                <!-- TikTok -->
                <button id="share-tt-btn"
                    style="display:flex;align-items:center;gap:0.8rem;padding:0.75rem 1rem;background:rgba(105,201,208,0.1);border:1px solid rgba(105,201,208,0.3);border-radius:9px;color:#69C9D0;font-size:0.88rem;font-weight:700;cursor:pointer;font-family:inherit;transition:all 0.2s;text-align:left;"
                    onmouseover="this.style.background='rgba(105,201,208,0.18)'" onmouseout="this.style.background='rgba(105,201,208,0.1)'"
                    onclick="App._shareOverlayCopy(this, true)">
                    <i class="ph ph-tiktok-logo" style="font-size:1.3rem;flex-shrink:0;"></i>
                    <div><div>Copiar link para TikTok</div><small style="font-weight:400;opacity:0.7;">Pega el link en tu perfil o video</small></div>
                </button>
                <!-- Ver landing -->
                <a href="drop.php?id=${productId}" target="_blank" rel="noopener noreferrer"
                    style="display:flex;align-items:center;gap:0.8rem;padding:0.75rem 1rem;background:var(--bg-secondary);border:1px solid var(--border-color);border-radius:9px;color:var(--text-secondary);font-size:0.88rem;font-weight:700;text-decoration:none;transition:all 0.2s;"
                    onmouseover="this.style.borderColor='var(--border-color)';this.style.color='var(--text-color)'" onmouseout="this.style.borderColor='var(--border-subtle)';this.style.color='var(--text-secondary)'">
                    <i class="ph ph-arrow-square-out" style="font-size:1.3rem;flex-shrink:0;"></i>
                    <div><div>Ver página del Drop</div><small style="font-weight:400;opacity:0.7;">Landing optimizada para compartir</small></div>
                </a>
            </div>
        </div>`;

        document.body.appendChild(overlay);

        // Wire up close and copy buttons
        overlay.querySelector('#share-close-btn').onclick = () => overlay.remove();
        this._shareOverlayCopyFn = (btnEl, silent) => copyFn(silent, btnEl);

        const escClose = e => { if (e.key === 'Escape') { overlay.remove(); document.removeEventListener('keydown', escClose); } };
        document.addEventListener('keydown', escClose);
    },

    _shareOverlayCopy(btnEl, silent = false) {
        if (this._shareOverlayCopyFn) this._shareOverlayCopyFn(btnEl, silent);
    },

    async placeOrder(productId) {
        const submitBtn = document.getElementById('qv-submit-btn');
        if (submitBtn) { submitBtn.disabled = true; submitBtn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Procesando...'; }
        const valid = this.validateOrderForm();
        if (!valid) { if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = '<i class="ph ph-lightning"></i> PAGAR AHORA'; } return; }
        const p = this.data.products.find(x => x.id == productId);
        if (!p) { FSModal.error('Producto no encontrado', 'Recarga la página e intenta de nuevo.'); if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = '<i class="ph ph-lightning"></i> PAGAR AHORA'; } return; }
        const base = (p.price || 0) * valid.qty;
        const dc = this._activeDiscount;
        const afterDc = dc ? (base - base * (parseFloat(dc.percentage) || 0) / 100) : base;
        const shipping = valid.shipping;
        const shipCost = shipping ? (shipping.cost || 0) : 0;
        const finalStr = (afterDc + shipCost).toFixed(2);
        const dcLine = dc ? '\nDescuento: -' + (dc.percentage || 0) + '% (código ' + dc.code + ')' : '';
        const shipLine = shipCost > 0
            ? '\nEnvío (' + (shipping?.zone || '') + '): +$' + shipCost.toFixed(2)
            : '\nEnvío: GRATIS';
        const info = 'Producto: ' + p?.name + '\nCantidad: ' + valid.qty + dcLine + shipLine + '\nTOTAL: $' + finalStr;
        FSModal.confirm('¿Confirmar Pedido?', info, async () => {
            const orderId = await this.processOrderData(productId, valid.name, valid.qty,
                document.getElementById('qv-size')?.value || '', document.getElementById('qv-color')?.value || App._getSelectedColor(),
                valid.phone, valid.address, (document.getElementById('qv-notes')?.value || '').trim(),
                shipping);
            if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = '<i class="ph ph-lightning"></i> PAGAR AHORA'; }
            if (orderId) {
                this._closeQV();
                FSModal.orderCode(orderId, function () { window.location.href = 'index.html'; });
            }
        }, 'Confirmar Pedido', '#00CC66');
    },

    // ── PROFESSIONAL SOLD OUT UX ─────────────────────────────────
    handleCheckoutSubmit(productId) {
        const p = this.data.products.find(x => x.id == productId);
        if (!p) return;
        
        const stock = parseInt(p.stock) || 0;
        const qty = parseInt(document.getElementById('qv-qty')?.value) || 1;
        
        // 1. Revalidación estricta de stock justo antes de pagar
        if (stock <= 0) {
            this.showSoldOutUX(productId);
            return;
        }
        
        if (qty > stock) {
            FSModal.warning('Stock Limitado', `Atención: Alguien acaba de comprar. Solo nos quedan ${stock} unidades disponibles. Actualizando cantidad...`);
            document.getElementById('qv-qty').value = stock;
            this.updatePriceDisplay(p.price);
            this._goToWizardStep(3); // Redirigir a modificar cantidad
            return;
        }
        
        // 2. Todo correcto, proceder al pedido normal
        this.placeOrder(productId);
    },

    showSoldOutUX(productId) {
        // Enviar al usuario al paso 1 para que vea sus selecciones y el banner
        this._goToWizardStep(1);
        
        // Insertar banner de aviso visual si no existe
        if (!document.getElementById('qv-soldout-banner')) {
            const colorBlock = document.querySelector('.qv-color-block') || document.querySelector('.checkout-section');
            if (colorBlock) {
                colorBlock.insertAdjacentHTML('afterend', `
                    <div id="qv-soldout-banner" style="margin-top:1.5rem; padding:1.2rem; background:rgba(255,50,50,0.08); border:1px solid rgba(255,50,50,0.25); border-radius:8px; display:flex; align-items:center; gap:1rem; animation: fadeSlideUp 0.4s ease forwards;">
                        <i class="ph-fill ph-warning-circle" style="color:#FF5555; font-size:2rem; flex-shrink:0;"></i>
                        <div>
                            <div style="color:var(--text-color); font-weight:800; font-size:1rem; text-transform:uppercase; letter-spacing:1px; margin-bottom:4px;">¡Producto Agotado!</div>
                            <div style="color:var(--text-secondary); font-size:0.85rem; line-height:1.4;">Otra persona acaba de llevarse la última unidad. Por favor, explora opciones similares.</div>
                        </div>
                    </div>
                `);
            }
        }
        
        // Transformar todos los botones de acción del wizard a un CTA útil
        document.querySelectorAll('.wizard-actions .ch-btn-main, #qv-submit-btn').forEach(btn => {
            btn.className = 'btn-pro-checkout btn-sold-out-action';
            btn.innerHTML = '<i class="ph ph-magnifying-glass"></i> EXPLORAR SIMILARES';
            btn.onclick = () => {
                App._closeQV();
                document.getElementById('catalog-section')?.scrollIntoView({behavior: 'smooth'});
            };
        });
        
        // Deshabilitar inputs que ya no tienen sentido
        const qtyInput = document.getElementById('qv-qty');
        const sizeInput = document.getElementById('qv-size');
        if (qtyInput) qtyInput.disabled = true;
        if (sizeInput) sizeInput.disabled = true;
    },

    // ══════════════════════════════════════════════════════════
    // FOCUS TRAP — WCAG 2.1.2
    // ══════════════════════════════════════════════════════════
    _trapFocus(container) {
        const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
        const els = Array.from(container.querySelectorAll(FOCUSABLE)).filter(el => !el.closest('[style*="display:none"]'));
        if (!els.length) return;
        const first = els[0], last = els[els.length - 1];
        first.focus();
        this._focusTrapHandler = e => {
            if (e.key !== 'Tab') return;
            if (e.shiftKey) {
                if (document.activeElement === first) { e.preventDefault(); last.focus(); }
            } else {
                if (document.activeElement === last)  { e.preventDefault(); first.focus(); }
            }
        };
        container.addEventListener('keydown', this._focusTrapHandler);
        this._focusTrapContainer = container;
    },
    _releaseFocus() {
        if (this._focusTrapContainer && this._focusTrapHandler) {
            this._focusTrapContainer.removeEventListener('keydown', this._focusTrapHandler);
        }
        this._focusTrapContainer = null;
        this._focusTrapHandler   = null;
    },

    // ══════════════════════════════════════════════════════════
    // MARQUEE — poblar y adaptar a categorías reales
    // ══════════════════════════════════════════════════════════
    _initMarquee() {
        const track = document.getElementById('fs-marquee-track');
        if (!track) return;
        const cats = (this.data.categories || []).filter(c => c.status === 'Activa').map(c => c.name);
        const items = [
            'Drops Exclusivos', 'Envíos Nacionales', 'Pago Contra Entrega',
            'Streetwear SV', 'Nueva Colección', ...cats,
            'Drops Exclusivos', 'Envíos Nacionales', 'Pago Contra Entrega',
            'Streetwear SV', 'Nueva Colección', ...cats
        ];
        track.innerHTML = items.map(t =>
            `<span class="fs-marquee-item">${t}<span class="fs-marquee-dot"></span></span>`
        ).join('');
    },

    // ══════════════════════════════════════════════════════════
    // DROP COUNTER ANIMADO
    // ══════════════════════════════════════════════════════════
    _animateDropCounter() {
        const el = document.getElementById('hero-drop-num');
        if (!el) return;
        const target = (this.data.products || []).filter(p => p.status !== 'Inactivo').length;
        if (target === 0) { document.getElementById('hero-drop-counter')?.remove(); return; }
        let current = 0;
        const duration = 1200;
        const start = performance.now();
        const tick = now => {
            const t = Math.min((now - start) / duration, 1);
            const ease = 1 - Math.pow(1 - t, 3);
            current = Math.round(ease * target);
            el.textContent = current;
            if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    },

    // ══════════════════════════════════════════════════════════
    // CARD PARALLAX TILT — desktop
    // ══════════════════════════════════════════════════════════
    _initCardParallax() {
        if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
        const grid = document.getElementById('product-grid');
        if (!grid) return;
        grid.addEventListener('mousemove', e => {
            const card = e.target.closest('.card');
            if (!card) return;
            const r = card.getBoundingClientRect();
            const x = ((e.clientX - r.left) / r.width  - 0.5) * 8;
            const y = ((e.clientY - r.top)  / r.height - 0.5) * -8;
            card.style.transform = `perspective(800px) rotateY(${x}deg) rotateX(${y}deg) scale(1.01)`;
        }, { passive: true });
        grid.addEventListener('mouseleave', e => {
            const card = e.target.closest?.('.card');
            if (card) card.style.transform = '';
        }, { passive: true });
        grid.addEventListener('mouseout', e => {
            if (!e.relatedTarget?.closest('.card')) {
                document.querySelectorAll('.card').forEach(c => c.style.transform = '');
            }
        }, { passive: true });
    },

    // ══════════════════════════════════════════════════════════
    // LIGHTBOX — modo foto
    // ══════════════════════════════════════════════════════════
    openLightbox(src, alt) {
        if (document.getElementById('fs-lightbox')) return;
        const lb = document.createElement('div');
        lb.id = 'fs-lightbox';
        lb.className = 'fs-lightbox';
        lb.innerHTML = `
            <img src="${src}" alt="${alt || 'Foto del drop'}" draggable="false">
            <button class="fs-lightbox-close" aria-label="Cerrar" onclick="document.getElementById('fs-lightbox').remove()">
                <i class="ph ph-x"></i>
            </button>`;
        lb.addEventListener('click', e => { if (e.target === lb) lb.remove(); });
        document.addEventListener('keydown', function esc(e) {
            if (e.key === 'Escape') { lb.remove(); document.removeEventListener('keydown', esc); }
        });
        document.body.appendChild(lb);
        if (navigator.vibrate) navigator.vibrate(4);
    },

    // ══════════════════════════════════════════════════════════
    // VIEW TRANSITIONS — cambio suave de catálogo
    // ══════════════════════════════════════════════════════════
    _withTransition(fn) {
        if (document.startViewTransition) {
            document.startViewTransition(fn);
        } else {
            fn();
        }
    },

    // ══════════════════════════════════════════════════════════
    // WISHLIST
    // ══════════════════════════════════════════════════════════
    _getWishlist() {
        try { return JSON.parse(localStorage.getItem('fs-wishlist') || '[]'); } catch { return []; }
    },
    _saveWishlist(list) {
        try { localStorage.setItem('fs-wishlist', JSON.stringify(list)); } catch {}
    },
    toggleWishlist(id, btn) {
        let list = this._getWishlist();
        const idx = list.indexOf(id);
        const saving = idx === -1;
        if (saving) list.push(id); else list.splice(idx, 1);
        this._saveWishlist(list);
        if (btn) {
            btn.classList.toggle('saved', saving);
            const icon = btn.querySelector('i');
            if (icon) icon.className = saving ? 'ph-fill ph-heart' : 'ph ph-heart';
        }
        if (navigator.vibrate) navigator.vibrate(saving ? [6, 30, 6] : [4]);
        // Actualizar todos los botones de ese producto en el grid
        document.querySelectorAll(`.card-wishlist-btn[onclick*="toggleWishlist(${id}"]`).forEach(b => {
            b.classList.toggle('saved', saving);
            const ic = b.querySelector('i');
            if (ic) ic.className = saving ? 'ph-fill ph-heart' : 'ph ph-heart';
        });
    },

    // ══════════════════════════════════════════════════════════
    // RECENTLY VIEWED
    // ══════════════════════════════════════════════════════════
    _trackRecentlyViewed(id) {
        try {
            let rv = JSON.parse(sessionStorage.getItem('fs-rv') || '[]');
            rv = [id, ...rv.filter(x => x !== id)].slice(0, 6);
            sessionStorage.setItem('fs-rv', JSON.stringify(rv));
        } catch {}
    },
    _renderRecentlyViewed() {
        try {
            const rv = JSON.parse(sessionStorage.getItem('fs-rv') || '[]');
            const old = document.getElementById('fs-recently-section');
            if (old) old.remove();
            if (rv.length < 2) return;
            const prods = rv.map(id => (this.data.products || []).find(p => p.id == id && p.status !== 'Inactivo')).filter(Boolean);
            if (prods.length < 2) return;
            const section = document.createElement('div');
            section.id = 'fs-recently-section';
            section.className = 'fs-recently-section';
            section.innerHTML = `
                <div class="fs-recently-label">Viste antes</div>
                <div class="fs-recently-grid">
                    ${prods.map(p => `
                        <div class="fs-recently-item" onclick="App.openQuickView(${p.id})">
                            <img class="fs-recently-img" src="${p.img}" alt="${p.name}" loading="lazy" onerror="this.src='https://placehold.co/120x160/111/333?text=FS'">
                            <div class="fs-recently-name">${p.name}</div>
                            <div class="fs-recently-price">$${parseFloat(p.price).toFixed(2)}</div>
                        </div>`).join('')}
                </div>`;
            const grid = document.getElementById('product-grid');
            if (grid) grid.parentNode.insertBefore(section, grid);
        } catch {}
    },

    // ══════════════════════════════════════════════════════════
    // INTERSECTIONOBSERVER — card reveal
    // ══════════════════════════════════════════════════════════
    _observeCards() {
        if (!('IntersectionObserver' in window)) {
            document.querySelectorAll('.card-reveal').forEach(c => c.classList.add('visible'));
            return;
        }
        const io = new IntersectionObserver((entries) => {
            entries.forEach((entry, i) => {
                if (entry.isIntersecting) {
                    setTimeout(() => entry.target.classList.add('visible'), i * 60);
                    io.unobserve(entry.target);
                }
            });
        }, { threshold: 0.08 });
        document.querySelectorAll('.card-reveal').forEach(c => io.observe(c));
    },

    // ══════════════════════════════════════════════════════════
    // GUÍA DE TALLAS
    // ══════════════════════════════════════════════════════════
    openSizeGuide() {
        if (document.getElementById('fs-size-guide')) return;
        const overlay = document.createElement('div');
        overlay.id = 'fs-size-guide';
        overlay.className = 'size-guide-overlay';
        overlay.innerHTML = `
            <div class="size-guide-sheet" role="dialog" aria-modal="true" aria-label="Guía de tallas">
                <div class="size-guide-handle"></div>
                <div class="size-guide-title">Guía de tallas</div>
                <table class="size-guide-table">
                    <thead><tr><th>Talla</th><th>Pecho (cm)</th><th>Largo (cm)</th><th>Hombro (cm)</th></tr></thead>
                    <tbody>
                        <tr><td>XS</td><td>86–91</td><td>66</td><td>42</td></tr>
                        <tr><td>S</td><td>91–96</td><td>69</td><td>44</td></tr>
                        <tr><td>M</td><td>96–101</td><td>72</td><td>46</td></tr>
                        <tr><td>L</td><td>101–106</td><td>74</td><td>48</td></tr>
                        <tr><td>XL</td><td>106–111</td><td>76</td><td>50</td></tr>
                        <tr><td>XXL</td><td>111–116</td><td>78</td><td>52</td></tr>
                    </tbody>
                </table>
                <p style="font-size:0.7rem;color:var(--text-secondary);margin-top:1rem;line-height:1.6;">Medidas aproximadas. Si estás entre dos tallas, elige la más grande para un look oversize.</p>
            </div>`;
        overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
        document.body.appendChild(overlay);
        if (navigator.vibrate) navigator.vibrate(4);
    },

    // ══════════════════════════════════════════════════════════
    // PULL-TO-REFRESH
    // ══════════════════════════════════════════════════════════
    _initPullToRefresh() {
        if (window.innerWidth > 768) return;
        let startY = 0, pulling = false;
        const indicator = document.createElement('div');
        indicator.id = 'ptr-indicator';
        indicator.style.cssText = 'position:fixed;top:0;left:50%;transform:translateX(-50%) translateY(-60px);z-index:9999;background:var(--accent-color,#FF0000);color:#fff;font-family:var(--font-heading,Outfit,sans-serif);font-size:0.62rem;font-weight:900;letter-spacing:2px;text-transform:uppercase;padding:0.4rem 1rem;border-radius:0 0 20px 20px;transition:transform 0.2s;pointer-events:none;';
        indicator.textContent = 'Soltar para actualizar';
        document.body.appendChild(indicator);

        document.addEventListener('touchstart', e => {
            if (window.scrollY === 0) { startY = e.touches[0].clientY; pulling = true; }
        }, { passive: true });
        document.addEventListener('touchmove', e => {
            if (!pulling) return;
            const dy = e.touches[0].clientY - startY;
            if (dy > 10 && dy < 100) indicator.style.transform = `translateX(-50%) translateY(${Math.min(dy - 60, 0)}px)`;
            if (dy >= 70) indicator.style.transform = 'translateX(-50%) translateY(0)';
        }, { passive: true });
        document.addEventListener('touchend', async e => {
            if (!pulling) return;
            pulling = false;
            const dy = e.changedTouches[0].clientY - startY;
            indicator.style.transform = 'translateX(-50%) translateY(-60px)';
            if (dy >= 70) {
                if (navigator.vibrate) navigator.vibrate(10);
                indicator.textContent = 'Actualizando...';
                indicator.style.transform = 'translateX(-50%) translateY(0)';
                await this.fetchData();
                this.calculateTrending();
                this.renderTrending();
                this.renderFilters();
                this.renderProducts();
                setTimeout(() => { indicator.style.transform = 'translateX(-50%) translateY(-60px)'; indicator.textContent = 'Soltar para actualizar'; }, 400);
            }
        }, { passive: true });
    },

    // ══════════════════════════════════════════════════════════
    // PWA INSTALL PROMPT — mostrar tras primer pedido
    // ══════════════════════════════════════════════════════════
    _initPWAInstall() {
        window.addEventListener('beforeinstallprompt', e => {
            e.preventDefault();
            this._pwaPrompt = e;
        });
    },
    _triggerPWAInstall() {
        if (!this._pwaPrompt) return;
        if (localStorage.getItem('fs-pwa-installed')) return;
        setTimeout(() => {
            const banner = document.createElement('div');
            banner.id = 'fs-pwa-banner';
            banner.style.cssText = 'position:fixed;bottom:calc(1rem + env(safe-area-inset-bottom));left:1rem;right:1rem;z-index:9998;background:var(--card-bg);border:1px solid var(--border-color);border-radius:14px;padding:1rem 1.125rem;display:flex;align-items:center;gap:0.75rem;box-shadow:0 8px 32px rgba(0,0,0,0.3);animation:slideUpSheet 0.3s ease;';
            banner.innerHTML = `
                <div style="flex:1;">
                    <div style="font-family:var(--font-heading);font-size:0.7rem;font-weight:900;text-transform:uppercase;letter-spacing:1.5px;color:var(--text-color);margin-bottom:0.2rem;">Instala FakeStyle</div>
                    <div style="font-size:0.72rem;color:var(--text-secondary);line-height:1.4;">Accede más rápido a los drops desde tu pantalla de inicio.</div>
                </div>
                <button onclick="App._acceptPWA()" style="background:var(--accent-color,#FF0000);color:var(--text-color);border:none;border-radius:8px;padding:0.5rem 0.9rem;font-family:var(--font-heading);font-size:0.65rem;font-weight:900;letter-spacing:1px;text-transform:uppercase;cursor:pointer;white-space:nowrap;">Instalar</button>
                <button onclick="document.getElementById('fs-pwa-banner').remove()" style="background:none;border:none;color:var(--text-secondary);cursor:pointer;font-size:1.2rem;padding:0.25rem;line-height:1;">×</button>`;
            document.body.appendChild(banner);
        }, 2000);
    },
    async _acceptPWA() {
        if (!this._pwaPrompt) return;
        this._pwaPrompt.prompt();
        const { outcome } = await this._pwaPrompt.userChoice;
        if (outcome === 'accepted') localStorage.setItem('fs-pwa-installed', '1');
        const b = document.getElementById('fs-pwa-banner');
        if (b) b.remove();
        this._pwaPrompt = null;
    },

    // ══════════════════════════════════════════════════════════
    // TRACKER COLAPSABLE
    // ══════════════════════════════════════════════════════════
    _toggleTracker() {
        const body   = document.getElementById('tracker-body');
        const caret  = document.getElementById('tracker-caret');
        const result = document.getElementById('order-tracker-result');
        if (!body) return;
        const open = body.style.display === 'none' || body.style.display === '';
        body.style.display   = open ? 'flex' : 'none';
        if (result) result.style.display = open ? (result._wasVisible ? 'block' : 'none') : 'none';
        if (caret) caret.style.transform = open ? 'rotate(180deg)' : 'rotate(0deg)';
        if (open && navigator.vibrate) navigator.vibrate(4);
    },

    // ══════════════════════════════════════════════════════════
    // SKELETON LOADING
    // ══════════════════════════════════════════════════════════
    _showSkeleton() {
        const skeletonCard = () => `
            <div class="skeleton-card">
                <div class="skeleton-img"></div>
                <div class="skeleton-line title"></div>
                <div class="skeleton-line price"></div>
            </div>`;
        const wrap = document.createElement('div');
        wrap.id = 'fs-skeleton-grid';
        wrap.className = 'skeleton-grid';
        wrap.style.cssText = 'padding:0 1rem;max-width:1400px;margin:2.5rem auto 0;';
        wrap.innerHTML = skeletonCard().repeat(4);
        document.body.appendChild(wrap);
    },
    _hideSkeleton() {
        const el = document.getElementById('fs-skeleton-grid');
        if (el) el.remove();
    },

    // ══════════════════════════════════════════════════════════
    // FAB CARRITO MOBILE
    // ══════════════════════════════════════════════════════════
    _initFAB() {
        /* FAB deshabilitado — bottom nav ya provee acceso al carrito en mobile */
    },
    _syncFAB() {
        /* FAB deshabilitado */
    },

    // ══════════════════════════════════════════════════════════
    // HAPTICS en agregar al carrito
    // ══════════════════════════════════════════════════════════
    _haptic(pattern = [8]) {
        if (navigator.vibrate) navigator.vibrate(pattern);
    },

    // ══════════════════════════════════════════════════════════
    // CONTEO DE PRODUCTOS POR CATEGORÍA en filtros
    // ══════════════════════════════════════════════════════════
    renderFiltersWithCount() {
        const filterWrap = document.getElementById('filter-pills-wrap');
        if (!filterWrap) return;
        const cats = (this.data.categories || []).filter(c => c.status === 'Activa');
        const activeProds = (this.data.products || []).filter(p => p.status !== 'Inactivo');
        const allCount = activeProds.length;
        const buttons = filterWrap.querySelectorAll('.filter-btn');
        buttons.forEach(btn => {
            const cat = btn.dataset.cat;
            if (!cat) return;
            if (cat === 'All') {
                btn.textContent = `Todo (${allCount})`;
            } else {
                const count = activeProds.filter(p => p.category === cat).length;
                btn.textContent = `${cat} (${count})`;
            }
        });
    }

};

window.App = App;
window.FSModal = FSModal;
// NOTA: window.App = App ya expone todos los métodos directamente.
// Las líneas de wrapper que existían antes SOBREESCRIBÍAN _pickColor/_changeColor
// con funciones recursivas que llamaban App._pickColor → window.App._pickColor → sí mismas
// causando "Maximum call stack size exceeded" silencioso al seleccionar un color.

// ── FOOTER MODALS HELPER ────────────────────────────────────────
const FSFooter = {
    _confirmed: {},
    confirm(section) {
        this._confirmed[section] = true;
        const labels = {
            privacidad: 'Política de Privacidad',
            terminos: 'Términos y Condiciones',
            accesibilidad: 'Declaración de Accesibilidad',
            propiedad: 'Propiedad Intelectual'
        };
        FSModal.success('¡Gracias!', `Has confirmado la lectura de: ${labels[section] || section}.`);
    }
};
window.FSFooter = FSFooter;

// ── Error boundary global ─────────────────────────────────────────
window.addEventListener('error', e => {
    console.error('[FakeStyle Error]', e.message, e.filename, e.lineno);
});
window.addEventListener('unhandledrejection', e => {
    console.error('[FakeStyle Unhandled Promise]', e.reason);
    // Si el error ocurre durante el init, mostrar mensaje de recuperación
    const app = document.getElementById('app');
    if (app && !app.innerHTML.trim()) {
        app.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:60vh;gap:1rem;padding:2rem;text-align:center;">
            <div style="font-family:'Outfit',sans-serif;font-size:2.5rem;font-weight:900;color:var(--text-color);text-transform:uppercase;">FakeStyle.</div>
            <p style="color:var(--text-secondary);font-size:0.9rem;">Algo salió mal cargando la tienda. Recarga la página.</p>
            <button onclick="location.reload()" style="background:#FF0000;color:var(--text-color);border:none;padding:0.8rem 2rem;font-family:'Outfit',sans-serif;font-weight:900;font-size:0.75rem;letter-spacing:2px;text-transform:uppercase;cursor:pointer;border-radius:4px;">Recargar</button>
        </div>`;
    }
});

document.addEventListener('DOMContentLoaded', () => App.init());
