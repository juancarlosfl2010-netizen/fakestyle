// ═══════════════════════════════════════════════════════════════
// FakeStyle | admin.js — v5 RESPONSIVE + BOOTSTRAP 5.3.3 — v3 AUDITADO + DESCUENTOS + MODALES
// NUEVAS FUNCIONALIDADES:
//   - Sistema completo de códigos de descuento (CRUD)
//   - Sección de descuentos en sidebar + tabla con activar/desactivar
// BUGS CORREGIDOS (pre-existentes preservados):
//   - deleteOrder/changeOrderStatus busca por ID, no por índice
//   - confirm() nativo → AdminUI.showConfirm() en todas las acciones
//   - restoreBackup con confirmación modal
//   - Pedidos: columna descuento visible
//   - stat-card: contador de códigos activos
// ═══════════════════════════════════════════════════════════════

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

const COLOR_MAP = window.COLOR_MAP || { negro: '#111111', black: '#111111', blanco: '#f0f0f0', white: '#f0f0f0', rojo: '#CC0000', red: '#CC0000' };

const AdminUI = {
    init() {
        document.querySelectorAll('.sidebar-nav .nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                document.querySelectorAll('.sidebar-nav .nav-link').forEach(l => l.classList.remove('active'));
                link.classList.add('active');
                document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
                const target = document.getElementById('view-' + link.getAttribute('data-target'));
                if (target) target.classList.add('active');
                // Re-apply overlay state when navigating to Visuales (DOM is now visible)
                if (link.getAttribute('data-target') === 'visuals') {
                    AdminController.applyOverlayUI();
                    AdminController._loadSplashConfig();
                    AdminController._renderThemeManager();
                }
                if (link.getAttribute('data-target') === 'config') {
                    AdminController.applySettings();
                }
                if (link.getAttribute('data-target') === 'analytics') {
                    AdminController.loadAnalytics();
                }
                if (link.getAttribute('data-target') === 'push') {
                    AdminController.loadPushStats();
                }
                if (link.getAttribute('data-target') === 'access_log') {
                    AdminController.loadAccessLog();
                }
                if (window.innerWidth < 992) AdminController.closeSidebar();
            });
        });
    },

    openModal(id)  { const el = document.getElementById(id); if (el) el.classList.remove('hidden'); },
    closeModal(id) { const el = document.getElementById(id); if (el) el.classList.add('hidden'); },

    showPromptModal(title, placeholder, onConfirm) {
        const modal = document.getElementById('sys-alert-modal');
        const iconEl    = document.getElementById('sys-alert-icon');
        const titleEl   = document.getElementById('sys-alert-title');
        const msgEl     = document.getElementById('sys-alert-message');
        const actionsEl = document.getElementById('sys-alert-actions');
        if (!modal) { const v = window.prompt(title); if (v) onConfirm(v); return; }
        iconEl.innerHTML = '<i class="ph ph-pencil-simple" style="color:var(--accent);font-size:2.8rem;"></i>';
        titleEl.textContent = title;
        msgEl.innerHTML = `<input type="text" id="prompt-modal-input" placeholder="${placeholder}" maxlength="60"
            style="width:100%;background:rgba(255,255,255,0.03);border:1px solid #2a2a2a;border-radius:8px;
            color:#e8e8e8;font-family:Inter,sans-serif;font-size:0.88rem;padding:0.7rem 0.9rem;outline:none;
            margin-top:0.5rem;box-sizing:border-box;"/>`;
        actionsEl.innerHTML = '';
        const close = () => modal.classList.add('hidden');
        const btnOk  = document.createElement('button');
        const btnNo  = document.createElement('button');
        btnOk.textContent = 'Guardar';
        btnNo.textContent = 'Cancelar';
        btnOk.style.cssText  = 'background:linear-gradient(135deg,#FF1A1A,#CC0000);color:#fff;border:none;padding:0.7rem 1.8rem;border-radius:8px;font-family:Outfit,sans-serif;font-weight:900;font-size:0.78rem;text-transform:uppercase;cursor:pointer;';
        btnNo.style.cssText  = 'background:rgba(255,255,255,0.03);color:#888;border:1px solid #2a2a2a;padding:0.7rem 1.5rem;border-radius:8px;font-family:Outfit,sans-serif;font-weight:700;font-size:0.78rem;text-transform:uppercase;cursor:pointer;';
        btnOk.onclick = () => { const v = document.getElementById('prompt-modal-input')?.value?.trim(); if (v) { close(); onConfirm(v); } };
        btnNo.onclick = close;
        actionsEl.appendChild(btnOk);
        actionsEl.appendChild(btnNo);
        modal.classList.remove('hidden');
        setTimeout(() => { const inp = document.getElementById('prompt-modal-input'); inp?.focus(); inp?.addEventListener('keydown', e => { if (e.key==='Enter') btnOk.click(); if (e.key==='Escape') close(); }); }, 80);
    },

    showAlert(title, message, type = 'info') {
        const icons = { success: '<i class="ph ph-check-circle" style="color:#00CC66"></i>', error: '<i class="ph ph-x-circle" style="color:#FF3333"></i>', warning: '<i class="ph ph-warning" style="color:#FFCC00"></i>', info: '<i class="ph ph-info" style="color:#4A9FFF"></i>' };
        document.getElementById('sys-alert-icon').innerHTML    = icons[type] || icons.info;
        document.getElementById('sys-alert-title').innerText   = title;
        document.getElementById('sys-alert-message').innerText = message;
        document.getElementById('sys-alert-actions').innerHTML = `<button class="btn-primary" onclick="AdminUI.closeModal('sys-alert-modal')">Aceptar</button>`;
        this.openModal('sys-alert-modal');
    },

    showConfirm(title, message, onConfirm, confirmLabel = 'Confirmar', confirmColor = '#FF3333') {
        document.getElementById('sys-alert-icon').innerHTML    = '<i class="ph ph-warning" style="color:#FFCC00;font-size:3rem;"></i>';
        document.getElementById('sys-alert-title').innerText   = title;
        document.getElementById('sys-alert-message').innerText = message;
        document.getElementById('sys-alert-actions').innerHTML = `
            <button class="btn-primary" id="confirm-yes" style="background:${confirmColor};">${confirmLabel}</button>
            <button class="btn-ghost" style="border:1px solid var(--border-2);" onclick="AdminUI.closeModal('sys-alert-modal')">Cancelar</button>`;
        document.getElementById('confirm-yes').onclick = () => { this.closeModal('sys-alert-modal'); onConfirm(); };
        this.openModal('sys-alert-modal');
    },

    showToast(message, type = 'default') {
        const colors = { success: '#00CC66', error: '#FF3333', warning: '#FFCC00', default: '#fff' };
        const toast  = document.createElement('div');
        toast.className = 'toast';
        toast.style.borderLeftColor = colors[type] || colors.default;
        toast.innerHTML = `<i class="ph-fill ph-bell-ringing" style="font-size:1.4rem;color:${colors[type]||colors.default};flex-shrink:0;"></i> <span>${message}</span>`;
        document.getElementById('toast-container').appendChild(toast);
        setTimeout(() => toast.remove(), 5000);
    },

    setLoading(btnOrId, loading, label) {
        const btn = typeof btnOrId === 'string' ? document.getElementById(btnOrId) : btnOrId;
        if (!btn) return;
        if (loading) {
            btn._origHtml = btn.innerHTML;
            btn.disabled = true;
            btn.innerHTML = `<i class="ph ph-circle-notch ph-spin"></i> ${label || 'Procesando...'}`;
        } else {
            btn.disabled = false;
            btn.innerHTML = btn._origHtml || btn.innerHTML;
        }
    },

    async withLoading(btnOrId, label, fn) {
        this.setLoading(btnOrId, true, label);
        try { return await fn(); } finally { this.setLoading(btnOrId, false); }
    }
};

const AdminController = {
    data: { system: {}, products: [], categories: [], orders: [], sliders: [], backups: [], discountCodes: [] },
    lastOrderCount: 0,
    _csrfToken: null, // FIX #2: token CSRF para operaciones de escritura del admin

    async init() {
        try {
            const check   = await fetch('api/auth.php?action=check', { credentials: 'include' });
            const session = await check.json();
            if (!session.logged_in) { window.location.href = 'login.html'; return; }
            // FIX #2: guardar token CSRF recibido en el check de sesión
            if (session.csrf_token) this._csrfToken = session.csrf_token;
        } catch (e) { window.location.href = 'login.html'; return; }

        document.getElementById('admin-dashboard-wrapper').style.display = 'flex';
        await this.loadData();
        this.lastOrderCount = this.data.orders ? this.data.orders.length : 0;
        this.applySettings();
        this.bindEvents();
        this.renderAll();
        this.startOrderPolling();
    },

    async logout() {
        AdminUI.showConfirm('¿Cerrar sesión?', '¿Deseas salir del panel de administración?', async () => {
            try { await fetch('api/auth.php?action=logout', { credentials: 'include' }); } catch(e) { /* ignorar error de red */ }
            window.location.href = 'login.html';
        });
    },

    openSidebar() {
        document.getElementById('admin-sidebar').classList.add('open');
        document.getElementById('sidebar-overlay').classList.add('active');
        document.body.style.overflow = 'hidden';
        document.body.style.overflow = 'hidden';
    },
    closeSidebar() {
        document.getElementById('admin-sidebar').classList.remove('open');
        document.getElementById('sidebar-overlay').classList.remove('active');
        document.body.style.overflow = '';
        document.body.style.overflow = '';
    },

    async loadData() {
        const tryFetch = async (url) => {
            const res = await fetch(url, { credentials: 'include' });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const result = await res.json();
            if (!result.success) throw new Error(result.message || 'API error');
            return result.data;
        };
        // 1st attempt: .php (Vercel rewrite → /api/database). 2nd: direct (local dev)
        let data = null;
        for (const url of ['api/database.php', 'api/database']) {
            try { data = await tryFetch(url); break; } catch (_) {}
        }
        if (data) {
            this.data = Object.assign(this.data, data);
        } else {
            console.error('Error BD API: no se pudo conectar');
            AdminUI.showToast('Error al conectar con la base de datos. Revisa la consola.', 'error');
        }
        if (!this.data.system)         this.data.system         = { socials: {} };
        if (!this.data.backups)        this.data.backups         = [];
        if (!Array.isArray(this.data.discountCodes)) this.data.discountCodes = [];
    },

    async saveData(silent = false, loadingBtn = null) {
        try {
            if (loadingBtn) AdminUI.setLoading(loadingBtn, true, 'Guardando...');
            const res  = await fetch('api/database.php', {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': this._csrfToken || '' },
                body: JSON.stringify(this.data)
            });
            const data = await res.json();
            if (res.ok && data.success) {
                if (!silent) AdminUI.showAlert('Guardado', 'Cambios sincronizados correctamente.', 'success');
                return true;
            } else if (res.status === 403) {
                AdminUI.showAlert('Sesión expirada', 'Vuelve a iniciar sesión.', 'error');
                setTimeout(() => window.location.href = 'login.html', 2000);
            } else if (!silent) {
                AdminUI.showAlert('Error', data.message || 'Fallo al guardar.', 'error');
            }
        } catch (e) { if (!silent) AdminUI.showAlert('Error', 'Fallo de servidor.', 'error'); }
        finally { if (loadingBtn) AdminUI.setLoading(loadingBtn, false); }
        return false;
    },

    startOrderPolling() {
        setInterval(async () => {
            try {
                const res    = await fetch('api/database.php', { credentials: 'include' });
                const result = await res.json();
                if (result.success && result.data.orders) {
                    const newCount = result.data.orders.length;
                    if (newCount > this.lastOrderCount) {
                        AdminUI.showToast('¡Nuevo pedido recibido!', 'success');
                        this.data.orders   = result.data.orders;
                        this.data.products = result.data.products;
                        this.lastOrderCount = newCount;
                        this.renderOrders(); this.renderDrops();
                        document.getElementById('total-pedidos-count').innerText = newCount;
                    }
                }
            } catch (e) {}
        }, 10000);
    },

    applySettings() {
        if (this.data.system) {
            const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
            set('config-wa-num',       this.data.system.whatsappNumber);
            set('config-wa-msg',       this.data.system.whatsappMessage);
            set('config-shipping-msg', this.data.system.shippingMessage || 'Los envíos con pago contra entrega dependen de la ubicación y se realizan en un plazo máximo de 4 a 5 días.');
            set('social-fb',     this.data.system.socials?.facebook);
            set('social-ig',     this.data.system.socials?.instagram);
            set('social-tk',     this.data.system.socials?.tiktok);
            if (this.data.system.activeLogo) {
                const previewEl = document.getElementById('current-logo-preview');
                const isLight = document.documentElement.getAttribute('data-theme') === 'light';
                const currentLogo = isLight && this.data.system.activeLogoLight ? this.data.system.activeLogoLight : this.data.system.activeLogo;
                if (previewEl) {
                    previewEl.innerHTML = `<img src="${currentLogo}"
                                                style="max-width:100%; max-height:100%; object-fit:contain; display:block;">`;
                }
                
                const lightPreviewContainer = document.getElementById('light-logo-preview-container');
                if (lightPreviewContainer) {
                    if (this.data.system.activeLogoLight && this.data.system.activeLogoLight !== this.data.system.activeLogo) {
                        lightPreviewContainer.innerHTML = `<img src="${this.data.system.activeLogoLight}" style="max-width:100%; max-height:100%; object-fit:contain; display:block;">`;
                        lightPreviewContainer.style.display = 'flex';
                    } else {
                        lightPreviewContainer.style.display = 'none';
                    }
                }

                // Inject logo into admin navbar
                const adminLogoImg = document.getElementById('admin-logo-img');
                const adminLogoJc  = document.getElementById('admin-logo-jc');
                if (adminLogoImg) { adminLogoImg.src = this.data.system.activeLogo; adminLogoImg.style.display = 'block'; }
                if (adminLogoJc)  adminLogoJc.style.display = 'none';
            }
            // Apply saved theme to admin panel
            if (this.data.system.theme) {
                this._currentThemeDraft = { ...this._THEME_DEFAULTS, ...this.data.system.theme };
                this._applyThemeDraftLive();
            }
            // Overlay toggle — deferred to applyOverlayUI() since section may be hidden on load
            this.applyOverlayUI();
        }
    },

    applyOverlayUI() {
        if (!this.data.system) return;
        const overlayEnabled = this.data.system.sliderOverlay !== false; // default true
        const overlayCheck   = document.getElementById('slider-overlay-enabled');
        const overlayLabel   = document.getElementById('overlay-status-label');
        if (overlayCheck) overlayCheck.checked = overlayEnabled;
        if (overlayLabel) {
            overlayLabel.textContent = overlayEnabled ? 'Activo' : 'Desactivado';
            overlayLabel.style.color = overlayEnabled ? 'var(--success)' : 'var(--danger)';
        }
    },

    async toggleSliderOverlay(enabled) {
        if (!this.data.system) this.data.system = {};
        this.data.system.sliderOverlay = enabled;
        this.applyOverlayUI();
        const ok = await this.saveData(false);
        if (ok) AdminUI.showToast(`Overlay del slider ${enabled ? 'activado' : 'desactivado'}.`, enabled ? 'success' : 'warning');
    },

    async uploadImagePHP(file, extraData = {}) {
        const fd = new FormData(); fd.append('image', file);
        for (const [k, v] of Object.entries(extraData)) fd.append(k, v);
        try {
            // FIX #2: incluir token CSRF — upload.php ahora requiere sesión admin
            const res    = await fetch('api/upload.php', {
                method: 'POST',
                credentials: 'include',
                headers: { 'X-CSRF-Token': AdminController._csrfToken || '' },
                body: fd
            });
            const result = await res.json();
            if (result.success) return extraData.returnFull ? result : result.url;
        } catch (e) {}
        return new Promise(resolve => {
            const r = new FileReader(); r.onload = e => resolve(e.target.result); r.readAsDataURL(file);
        });
    },

    // ── Splash Screen Config ─────────────────────────────────────
    _loadSplashConfig() {
        const color = this.data.system?.splashBg || '#000000';
        const colorEl   = document.getElementById('splash-bg-color');
        const hexEl     = document.getElementById('splash-bg-hex');
        const previewEl = document.getElementById('splash-bg-preview');
        if (colorEl)   colorEl.value           = color;
        if (hexEl)     hexEl.value             = color;
        if (previewEl) previewEl.style.background = color;
    },
    onSplashBgChange(value) {
        const hexEl     = document.getElementById('splash-bg-hex');
        const previewEl = document.getElementById('splash-bg-preview');
        if (hexEl)     hexEl.value               = value;
        if (previewEl) previewEl.style.background = value;
    },
    onSplashBgHexInput(value) {
        if (!/^#[0-9A-Fa-f]{6}$/.test(value)) return;
        const colorEl   = document.getElementById('splash-bg-color');
        const previewEl = document.getElementById('splash-bg-preview');
        if (colorEl)   colorEl.value              = value;
        if (previewEl) previewEl.style.background = value;
    },
    async saveSplashConfig() {
        const hex = document.getElementById('splash-bg-hex')?.value || '#000000';
        if (!this.data.system) this.data.system = {};
        this.data.system.splashBg = hex;
        // Sync localStorage immediately so storefront avoids FOUC on next load
        try {
            const cachedSplash = { bg: hex, accent: this.data.system.splashAccent || this.data.system.theme?.accentColor || '#FF0000' };
            if (this.data.system.activeLogo) cachedSplash.logo = this.data.system.activeLogo;
            localStorage.setItem('fs_splash_theme', JSON.stringify(cachedSplash));
            document.documentElement.style.setProperty('--fs-splash-bg', hex);
        } catch(e) {}
        // Find the save button via onclick attribute
        const btn = document.querySelector('button[onclick*="saveSplashConfig"]');
        AdminUI.setLoading(btn, true, 'Guardando...');
        const ok = await this.saveData(false);
        if (btn) AdminUI.setLoading(btn, false);
        if (ok) AdminUI.showToast('Color del splash guardado.', 'success');
    },

    async generateLightLogoBase64(base64Src) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                ctx.drawImage(img, 0, 0);
                
                try {
                    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                    const data = imageData.data;
                    for (let i = 0; i < data.length; i += 4) {
                        // Si el pixel tiene opacidad (no es completamente transparente)
                        if (data[i+3] > 0) {
                            data[i] = 0;   // R
                            data[i+1] = 0; // G
                            data[i+2] = 0; // B
                            // Mantenemos data[i+3] igual (Alpha intacto)
                        }
                    }
                    ctx.putImageData(imageData, 0, 0);
                    resolve(canvas.toDataURL('image/png'));
                } catch (e) {
                    resolve(base64Src);
                }
            };
            img.onerror = () => resolve(base64Src);
            img.src = base64Src;
        });
    },

    async updateSystemLogo() {
        const file = document.getElementById('system-logo-upload').files[0];
        if (!file) return AdminUI.showAlert('Atención', 'Selecciona una imagen.', 'warning');
        const btn = document.querySelector('button[onclick*="updateSystemLogo"]');
        AdminUI.setLoading(btn, true, 'Subiendo...');
        try {
            const result = await this.uploadImagePHP(file, { isLogo: 'true', returnFull: true });
            if (!this.data.system) this.data.system = {};
            
            if (result && typeof result === 'object' && result.success) {
                this.data.system.activeLogo = result.url;
                this.data.system.activeLogoLight = result.lightUrl || result.url;
                AdminUI.showToast('Logo actualizado correctamente.', 'success');
            } else if (typeof result === 'string') {
                // Fallback (FileReader de base64 u otro error)
                this.data.system.activeLogo = result;
                // FIX: Generar variante negra físicamente usando Canvas cuando se usa el fallback local
                this.data.system.activeLogoLight = await this.generateLightLogoBase64(result);
                AdminUI.showToast('Logo actualizado (modo local).', 'success');
            } else {
                // Error del servidor
                const msg = (result && result.message) ? result.message : 'Error al subir el logo';
                AdminUI.showAlert('Error', msg, 'error');
            }
        } catch (err) {
            console.error('updateSystemLogo error:', err);
            AdminUI.showAlert('Error', 'Error de conexión al subir el logo.', 'error');
        } finally {
            this.applySettings();
            await this.saveData(false);
            if (btn) AdminUI.setLoading(btn, false);
        }
    },

    // ── RENDER ALL ────────────────────────────────────────────────
    renderAll() {
        this.renderDrops();
        this.renderOrders();
        this.renderCategories();
        this.renderVisuals();
        this.renderBackups();
        this.renderDiscounts();
        const activeDC = (this.data.discountCodes || []).filter(c => c.active).length;
        document.getElementById('total-drops-count').innerText    = this.data.products.length;
        document.getElementById('total-pedidos-count').innerText  = this.data.orders.length;
        document.getElementById('total-discounts-count').innerText = activeDC;
    },

    // ── DROPS ─────────────────────────────────────────────────────
    renderDrops() {
        const tbody     = document.getElementById('admin-table-body'); tbody.innerHTML = '';
        const catSelect = document.getElementById('drop-category');    catSelect.innerHTML = '';
        this.data.categories.forEach(c => {
            catSelect.innerHTML += `<option value="${c.name}">${c.name}</option>`;
        });
        if (!this.data.products.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="table-empty-state"><i class="ph ph-t-shirt"></i> Sin productos registrados.</td></tr>`;
            return;
        }
        this.data.products.forEach(p => {
            const stock = parseInt(p.stock) || 0;
            const badge = stock <= 0 ? '<span class="status-badge soldout">SOLD OUT</span>'
                : (p.status === 'Activo' ? '<span class="status-badge active">Activo</span>' : '<span class="status-badge inactive">Inactivo</span>');
            // Count orders for this product
            const orderCount = (this.data.orders || []).filter(o => {
                if (Array.isArray(o.itemsArray)) return o.itemsArray.some(i => String(i.productId) === String(p.id));
                return String(o.productId) === String(p.id);
            }).length;
            tbody.innerHTML += `<tr>
                <td>
                    <div class="product-cell">
                        <img src="${p.img}" class="table-img" loading="lazy" decoding="async" onerror="this.src='https://placehold.co/64x64/111/333?text=FS'">
                        <div class="product-cell-info">
                            <strong>${esc(p.name)}</strong>
                            <small>${esc(p.category)} · Stock: <b style="color:${stock<=0?'#FF4444':stock<=5?'#FFCC00':'#aaa'}">${stock}</b></small>
                            ${p.isLimited ? '<small style="color:#CC88FF">◆ Drop Limitado</small>' : ''}
                        </div>
                    </div>
                </td>
                <td>${badge}</td>
                <td>$${parseFloat(p.price).toFixed(2)}</td>
                <td style="text-align:center;">
                    ${orderCount > 0
                        ? `<span class="badge badge-danger">${orderCount} pedido${orderCount!==1?'s':''}</span>`
                        : '<span class="form-hint">—</span>'
                    }
                </td>
                <td>
                    <div class="btn-group-actions">
                        <button class="btn-icon btn-view" onclick="AdminController.openDropProductDetail(${p.id})" title="Ver ficha completa"><i class="ph ph-clipboard-text"></i></button>
                        <button class="btn-icon btn-edit" onclick="AdminController.openDropModal(${p.id})" title="Editar"><i class="ph ph-pencil-simple"></i></button>
                        <button class="btn-icon btn-delete" onclick="AdminController.deleteDrop(${p.id})" title="Eliminar"><i class="ph ph-trash"></i></button>
                    </div>
                </td>
            </tr>`;
        });
    },

    // ── PEDIDOS ───────────────────────────────────────────────────
    renderOrders() {
        const tbody = document.getElementById('pedidos-table-body'); tbody.innerHTML = '';
        if (!this.data.orders.length) {
            tbody.innerHTML = `<tr><td colspan="10" class="table-empty-state"><i class="ph ph-shopping-cart"></i> Sin pedidos registrados.</td></tr>`;
            return;
        }
        const statusColor = window.FS_CONSTANTS?.STATUS_COLORS || { 'Pendiente':'#FFCC00', 'Preparando':'#FF8C00', 'Enviado':'#00AAFF', 'Entregado':'#00CC66', 'Cancelado':'#FF3333' };
        this.data.orders.slice().reverse().forEach(o => {
            const sc = statusColor[o.status] || '#888';
            const dcHtml = o.discountCode
                ? `<span class="status-badge active">${o.discountCode} −${o.discountPct||0}%</span><br><small class="form-hint">−$${(o.discountSaved||0).toFixed(2)}</small>`
                : '<span style="color:#333;">—</span>';
            const shipHtml = (o.shippingCost > 0)
                ? `<span class="badge badge-pending">+$${parseFloat(o.shippingCost).toFixed(2)}</span><br><small class="form-hint">${o.shippingZone||'Zona'}</small>`
                : `<span class="status-badge active">GRATIS</span>`;
            tbody.innerHTML += `<tr>
                <td>#${o.id}</td>
                <td><strong>${esc(o.customer)}</strong>${o.phone ? `<br><small class="form-hint">${esc(o.phone)}</small>` : ''}</td>
                <td>${Array.isArray(o.itemsArray) && o.itemsArray.length > 1
                    ? o.itemsArray.map(i => `<div class="order-item-line">${esc(i.name)} <span>· ${esc(i.size)}/${esc(i.color)} ×${i.qty}</span></div>`).join('')
                    : esc(o.items) + `<br><small class="form-hint">×${o.quantity||1} | ${esc(o.size||'')} | ${esc(o.color||'')}</small>`
                }</td>
                <td><small>${esc(o.address||'—')}</small>${o.notes ? `<br><small class="form-hint">Obs: ${esc(o.notes)}</small>` : ''}</td>
                <td>${o.date}</td>
                <td>${dcHtml}</td>
                <td>${shipHtml}</td>
                <td><strong>$${parseFloat(o.total||0).toFixed(2)}</strong></td>
                <td>
                    <select class="status-select" onchange="AdminController.changeOrderStatus('${o.id}', this.value)"
                            style="border-color:${sc};color:${sc};">
                        <option value="Pendiente"  ${o.status==='Pendiente'?'selected':''}>⏳ Pendiente</option>
                        <option value="Preparando" ${o.status==='Preparando'?'selected':''}>\u{1F4E6} Preparando</option>
                        <option value="Enviado"    ${o.status==='Enviado'?'selected':''}>\u{1F69A} Enviado</option>
                        <option value="Entregado"  ${o.status==='Entregado'?'selected':''}>✅ Entregado</option>
                        <option value="Cancelado"  ${o.status==='Cancelado'?'selected':''}>❌ Cancelado</option>
                    </select>
                </td>
                <td>
                    <div style="display:flex;gap:0.4rem;align-items:center;">
                        <button class="btn-icon btn-edit" onclick="AdminController.openOrderDetail('${o.id}')" title="Ver detalle"><i class="ph ph-eye"></i></button>
                        <button class="btn-icon btn-delete" onclick="AdminController.deleteOrder('${o.id}')" title="Eliminar"><i class="ph ph-trash"></i></button>
                    </div>
                </td>
            </tr>`;
        });
    },

    // ── CATEGORÍAS ────────────────────────────────────────────────
    renderCategories() {
        const grid = document.getElementById('categories-grid'); grid.innerHTML = '';
        if (!this.data.categories.length) {
            grid.innerHTML = '<p class="form-hint" style="grid-column:1/-1;padding:1rem 0;"><i class="ph ph-squares-four"></i> Sin categorías. Crea la primera.</p>'; return;
        }
        this.data.categories.forEach((c, i) => {
            const statusBadge = c.status === 'Activa'
                ? '<span class="status-badge active">Activa</span>'
                : '<span class="status-badge inactive">Inactiva</span>';
            grid.innerHTML += `<div class="card-item">
                <div class="flex-between">
                    <h4 style="font-size:0.9rem;">${c.name}</h4>
                    ${statusBadge}
                </div>
                <div class="btn-group-actions" style="margin-top:1rem;">
                    <button class="btn-outline" style="flex:1;" onclick="AdminController.openCategoryModal('${c.name}')">
                        <i class="ph ph-pencil-simple"></i> Editar
                    </button>
                    <button class="btn-icon btn-delete" onclick="AdminController.deleteCategory(${i})" title="Eliminar">
                        <i class="ph ph-trash"></i>
                    </button>
                </div>
            </div>`;
        });
    },

    // ── VISUALES ─────────────────────────────────────────────────
    renderVisuals() {
        // Pre-cargar color del splash
        setTimeout(() => this._loadSplashConfig(), 0);
        const grid = document.getElementById('sliders-grid'); grid.innerHTML = '';
        if (!this.data.sliders.length) {
            grid.innerHTML = '<p class="form-hint" style="grid-column:1/-1;padding:1rem 0;"><i class="ph ph-images"></i> Sin sliders creados. Agrega el primero.</p>'; return;
        }
        this.data.sliders.forEach((s, i) => {
            const st = s.style || {};
            grid.innerHTML += `<div class="card-item slider-card">
                <div class="slider-thumb">
                    <img src="${s.img}" loading="lazy" onerror="this.src='https://placehold.co/300x120/111/333?text=IMG'">
                </div>
                <div style="padding:0.75rem 0 0;">
                    <h4 class="slider-card-title">${s.title}</h4>
                    <p class="slider-card-tag">${s.tag}</p>
                    <small class="slider-card-meta"><i class="ph ph-text-aa"></i> ${st.titleFont||'Default'} · ${st.align||'Center'}</small>
                </div>
                <div class="btn-group-actions" style="margin-top:0.75rem;">
                    <button class="btn-outline" style="flex:1;" onclick="AdminController.openSliderEditModal(${i})">
                        <i class="ph ph-pencil-simple"></i> Editar
                    </button>
                    <button class="btn-outline" style="flex:1;" onclick="AdminController.openSliderStyleModal(${i})">
                        <i class="ph ph-palette"></i> Estilo
                    </button>
                    <button class="btn-icon btn-delete" onclick="AdminController.deleteSlider(${i})" title="Eliminar">
                        <i class="ph ph-trash"></i>
                    </button>
                </div>
            </div>`;
        });
        this._renderThemeManager();
    },

    // ══════════════════════════════════════════════════════════════
    //  THEME MANAGER
    // ══════════════════════════════════════════════════════════════
    _THEME_DEFAULTS: {
        bgColor:       '#000000',
        bgSecondary:   '#0a0a0a',
        textColor:     '#FFFFFF',
        textSecondary: '#888888',
        accentColor:   '#FF0000',
        accentHover:   '#CC0000',
        surfaceColor:  '#111111',
        surfaceHover:  '#1A1A1A',
        cardBg:        '#111111',
        modalBg:       '#0d0d0d',
        navbarBg:      '#000000',
        footerBg:      '#050505',
        borderColor:   '#222222',
        borderSubtle:  '#1a1a1a',
        linkColor:     '#FF0000',
        interactive:   '#FF0000',
        // ── Admin panel custom colors ──
        sidebarBg:     null,
        dashboardBg:   null,
        tableBg:       null,
        formBg:        null,
        formBorder:    null,
        // ── Tracker colors (configurables por temporada) ──
        trackerBg:         '#060606',
        trackerAccent:     '#FF0000',
        trackerBtnBg:      'rgba(255,0,0,0.10)',
        trackerBtnText:    '#dd2222',
        trackerBtnBorder:  'rgba(255,0,0,0.28)',
        trackerLabel:      '#999999',
        trackerText:       '#ffffff',
    },
    _THEME_PRESETS: [
        {
            id: 'default', name: 'Default', emoji: 'âš«',
            theme: null
        },
        {
            id: 'midnight_gold', name: 'Midnight Gold', emoji: 'ðŸŒ™',
            theme: {
                bgColor: '#0c0c0f', bgSecondary: '#111117',
                textColor: '#F5ECD7', textSecondary: '#A08C6E',
                accentColor: '#C9952A', accentHover: '#A37820',
                surfaceColor: '#18181F', surfaceHover: '#222230',
                cardBg: '#18181F', modalBg: '#12121A',
                navbarBg: '#0c0c0f', footerBg: '#080810',
                borderColor: '#2E2820', borderSubtle: '#1C1812',
                linkColor: '#C9952A', interactive: '#C9952A',
                trackerBg: '#0c0c0f', trackerAccent: '#C9952A',
                trackerBtnBg: 'rgba(201,149,42,0.10)', trackerBtnText: '#C9952A',
                trackerBtnBorder: 'rgba(201,149,42,0.28)',
                trackerLabel: '#7A6D5C', trackerText: '#F5ECD7',
            }
        },
        {
            id: 'cyberpunk_neon', name: 'Cyberpunk Neon', emoji: 'âš¡',
            theme: {
                bgColor: '#080B14', bgSecondary: '#0D1020',
                textColor: '#E0F4FF', textSecondary: '#7AB8E0',
                accentColor: '#FF2D78', accentHover: '#D41F5F',
                surfaceColor: '#111626', surfaceHover: '#182040',
                cardBg: '#111626', modalBg: '#0C1020',
                navbarBg: '#080B14', footerBg: '#040810',
                borderColor: '#1E2A44', borderSubtle: '#131C30',
                linkColor: '#FF2D78', interactive: '#FF2D78',
                trackerBg: '#080B14', trackerAccent: '#00F0FF',
                trackerBtnBg: 'rgba(0,240,255,0.08)', trackerBtnText: '#00D0E0',
                trackerBtnBorder: 'rgba(0,240,255,0.25)',
                trackerLabel: '#4A7090', trackerText: '#E0F4FF',
            }
        },
        {
            id: 'sage_forest', name: 'Sage Forest', emoji: 'ðŸŒ¿',
            theme: {
                bgColor: '#0B130E', bgSecondary: '#111A14',
                textColor: '#E8F0E4', textSecondary: '#8AAD90',
                accentColor: '#4CAF72', accentHover: '#3A9060',
                surfaceColor: '#162019', surfaceHover: '#1F2E22',
                cardBg: '#162019', modalBg: '#101A13',
                navbarBg: '#0B130E', footerBg: '#070E09',
                borderColor: '#1E3024', borderSubtle: '#141F17',
                linkColor: '#4CAF72', interactive: '#4CAF72',
                trackerBg: '#0B130E', trackerAccent: '#4CAF72',
                trackerBtnBg: 'rgba(76,175,114,0.10)', trackerBtnText: '#4CAF72',
                trackerBtnBorder: 'rgba(76,175,114,0.28)',
                trackerLabel: '#5A7D62', trackerText: '#E8F0E4',
            }
        },
        {
            id: 'classic_light', name: 'Classic Light', emoji: 'â˜€️',
            theme: {
                bgColor: '#F8F8F8', bgSecondary: '#EFEFEF',
                textColor: '#111111', textSecondary: '#555555',
                accentColor: '#1A1AFF', accentHover: '#0000CC',
                surfaceColor: '#FFFFFF', surfaceHover: '#EBEBEB',
                cardBg: '#FFFFFF', modalBg: '#FFFFFF',
                navbarBg: '#FFFFFF', footerBg: '#E8E8E8',
                borderColor: '#D8D8D8', borderSubtle: '#E8E8E8',
                linkColor: '#1A1AFF', interactive: '#1A1AFF',
                trackerBg: '#F0F0F0', trackerAccent: '#1A1AFF',
                trackerBtnBg: 'rgba(26,26,255,0.07)', trackerBtnText: '#1A1AFF',
                trackerBtnBorder: 'rgba(26,26,255,0.22)',
                trackerLabel: '#888888', trackerText: '#111111',
            }
        },
    ],

    // Temas base para el toggle Oscuro / Claro
    _MODE_DARK: {
        bgColor:       '#000000',
        bgSecondary:   '#0a0a0a',
        textColor:     '#FFFFFF',
        textSecondary: '#888888',
        accentColor:   '#FF0000',
        accentHover:   '#CC0000',
        surfaceColor:  '#111111',
        surfaceHover:  '#1A1A1A',
        cardBg:        '#111111',
        modalBg:       '#0d0d0d',
        navbarBg:      '#000000',
        footerBg:      '#050505',
        borderColor:   '#222222',
        borderSubtle:  '#1a1a1a',
        linkColor:     '#FF0000',
        interactive:   '#FF0000',
        trackerBg:         '#060606',
        trackerAccent:     '#FF0000',
        trackerBtnBg:      'rgba(255,0,0,0.10)',
        trackerBtnText:    '#dd2222',
        trackerBtnBorder:  'rgba(255,0,0,0.28)',
        trackerLabel:      '#999999',
        trackerText:       '#ffffff',
    },
    _MODE_LIGHT: {
        bgColor:       '#FFFFFF',
        bgSecondary:   '#F5F5F5',
        textColor:     '#0A0A0A',
        textSecondary: '#555555',
        accentColor:   '#CC0000',
        accentHover:   '#990000',
        surfaceColor:  '#EFEFEF',
        surfaceHover:  '#E5E5E5',
        cardBg:        '#F8F8F8',
        modalBg:       '#FFFFFF',
        navbarBg:      '#FFFFFF',
        footerBg:      '#F0F0F0',
        borderColor:   '#DDDDDD',
        borderSubtle:  '#E8E8E8',
        linkColor:     '#CC0000',
        interactive:   '#CC0000',
        trackerBg:         '#F5F5F5',
        trackerAccent:     '#CC0000',
        trackerBtnBg:      'rgba(204,0,0,0.08)',
        trackerBtnText:    '#CC0000',
        trackerBtnBorder:  'rgba(204,0,0,0.25)',
        trackerLabel:      '#777777',
        trackerText:       '#0A0A0A',
    },

    _currentThemeDraft: null,

    // Detecta si el draft actual es "oscuro" o "claro"
    _detectCurrentMode() {
        const bg = (this._currentThemeDraft?.bgColor || '#000000').toLowerCase();
        // Parsear luminosidad del fondo
        const hex = bg.replace('#', '');
        if (!/^[0-9a-f]{6}$/.test(hex)) return 'dark';
        const r = parseInt(hex.slice(0,2),16);
        const g = parseInt(hex.slice(2,4),16);
        const b = parseInt(hex.slice(4,6),16);
        const lum = (0.299*r + 0.587*g + 0.114*b) / 255;
        return lum > 0.5 ? 'light' : 'dark';
    },

    _renderModeToggle() {
        const wrap = document.getElementById('theme-mode-toggle');
        if (!wrap) return;
        const activeMode = this._detectCurrentMode();

        wrap.innerHTML = `
        <button type="button" id="mode-btn-dark"
            onclick="AdminController._applyModeTheme('dark')"
            style="
                flex:1; min-width:140px; display:flex; align-items:center; justify-content:center;
                gap:0.6rem; padding:0.9rem 1.4rem; border-radius:10px; cursor:pointer;
                font-family:'Outfit',sans-serif; font-weight:700; font-size:0.88rem;
                transition:all 0.2s; border:2px solid;
                ${activeMode === 'dark'
                    ? 'background:var(--surface); color:var(--text); border-color:var(--accent,#FF0000); box-shadow:0 0 0 3px rgba(255,0,0,0.18);'
                    : 'background:transparent; color:var(--text-2); border-color:var(--border-2);'}
            ">
            <i class="ph ph-moon" style="font-size:1.2rem;"></i>
            Modo Oscuro
            ${activeMode === 'dark' ? '<i class="ph ph-check-circle" style="font-size:0.95rem;color:var(--accent,#FF0000);margin-left:0.2rem;"></i>' : ''}
        </button>
        <button type="button" id="mode-btn-light"
            onclick="AdminController._applyModeTheme('light')"
            style="
                flex:1; min-width:140px; display:flex; align-items:center; justify-content:center;
                gap:0.6rem; padding:0.9rem 1.4rem; border-radius:10px; cursor:pointer;
                font-family:'Outfit',sans-serif; font-weight:700; font-size:0.88rem;
                transition:all 0.2s; border:2px solid;
                ${activeMode === 'light'
                    ? 'background:var(--surface); color:var(--text); border-color:#CC0000; box-shadow:0 0 0 3px rgba(204,0,0,0.15);'
                    : 'background:transparent; color:var(--text-2); border-color:var(--border-2);'}
            ">
            <i class="ph ph-sun" style="font-size:1.2rem;"></i>
            Modo Claro
            ${activeMode === 'light' ? '<i class="ph ph-check-circle" style="font-size:0.95rem;color:#CC0000;margin-left:0.2rem;"></i>' : ''}
        </button>`;
    },

    _applyModeTheme(mode) {
        const base = mode === 'light' ? { ...this._MODE_LIGHT } : { ...this._MODE_DARK };
        // Preservar el accentColor actual si el usuario lo había personalizado
        const currentAccent = this._currentThemeDraft?.accentColor;
        if (currentAccent && currentAccent !== this._THEME_DEFAULTS.accentColor) {
            base.accentColor      = currentAccent;
            base.accentHover      = currentAccent;
            base.linkColor        = currentAccent;
            base.interactive      = currentAccent;
            base.trackerAccent    = currentAccent;
            base.trackerBtnText   = currentAccent;
            // Recalcular rgba del tracker con el acento actual
            const hex = currentAccent.replace('#','');
            if (/^[0-9a-f]{6}$/i.test(hex)) {
                const r = parseInt(hex.slice(0,2),16);
                const g = parseInt(hex.slice(2,4),16);
                const b = parseInt(hex.slice(4,6),16);
                base.trackerBtnBg     = `rgba(${r},${g},${b},0.10)`;
                base.trackerBtnBorder = `rgba(${r},${g},${b},0.28)`;
            }
        }
        base.presetId = mode === 'light' ? 'mode_light' : 'default';
        this._currentThemeDraft = base;
        this._applyThemeDraftLive();
        this._renderModeToggle();
        this._renderThemeManager();
        AdminUI.showToast(
            mode === 'light' ? 'â˜€️ Modo Claro aplicado. Guarda para publicar.' : 'ðŸŒ™ Modo Oscuro aplicado. Guarda para publicar.',
            'success'
        );
    },

    _renderThemeManager() {
        if (!this._currentThemeDraft) {
            this._currentThemeDraft = Object.assign({}, this._THEME_DEFAULTS, this.data.system?.theme || {});
        }

        // ── Toggle Modo Oscuro / Claro ──
        this._renderModeToggle();

        // ── Presets ──
        const presetsRow = document.getElementById('theme-presets-row');
        if (!presetsRow) return;
        const activePreset = this.data.system?.theme?.presetId || 'default';
        const customPresets = this.data.system?.customPresets || [];

        // Built-in presets (solo Default — el resto son dinámicos)
        let presetsHtml = this._THEME_PRESETS.map(p => `
            <div class="preset-chip-group" title="Preset base: ${p.name}">
                <button type="button" class="theme-preset-btn ${activePreset === p.id ? 'active' : ''}"
                    onclick="AdminController._applyPreset('${p.id}')">
                    ${p.emoji} ${p.name}
                </button>
                <button type="button" class="preset-chip-action dup"
                    title="Duplicar y personalizar"
                    onclick="AdminController._duplicatePreset('${p.id}')">
                    <i class="ph ph-copy"></i>
                </button>
            </div>`).join('');

        // Custom presets: user-created — con CRUD completo
        if (customPresets.length) {
            presetsHtml += '<div style="display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;">';
            presetsHtml += customPresets.map((cp, idx) => `
                <div class="preset-chip-group" title="Preset: ${cp.name}">
                    <button type="button" class="theme-preset-btn ${activePreset === cp.id ? 'active' : ''}"
                        onclick="AdminController._applyCustomPreset(${idx})">
                        ${cp.emoji || 'ðŸŽ¨'} ${cp.name}
                    </button>
                    <button type="button" class="preset-chip-action dup"
                        title="Renombrar preset"
                        onclick="AdminController._renameCustomPreset(${idx})">
                        <i class="ph ph-pencil-simple"></i>
                    </button>
                    <button type="button" class="preset-chip-action delete"
                        title="Eliminar preset"
                        onclick="AdminController._deleteCustomPreset(${idx})">
                        <i class="ph ph-x"></i>
                    </button>
                </div>`).join('');
            presetsHtml += '</div>';
        }

        // Botón crear nuevo preset
        presetsHtml += `<button type="button" class="btn-new-preset"
            onclick="AdminController._saveCurrentAsPreset()">
            <i class="ph ph-plus"></i> Guardar tema actual como preset
        </button>`;

        presetsRow.innerHTML = presetsHtml;

        // ── Color Pickers ──
        const pickerGrid = document.getElementById('theme-color-pickers');
        if (!pickerGrid) return;
        const fields = [
            { key: 'bgColor',       label: 'Fondo principal',        icon: 'ph-square-half',       desc: 'Color de fondo de toda la página. Es el color dominante que el cliente ve primero al abrir la tienda.' },
            { key: 'bgSecondary',   label: 'Fondo secundario',       icon: 'ph-square-half-bottom', desc: 'Fondo de secciones alternas (ej. sección de rastreo de pedido, banners internos). Suele ser un tono ligeramente más claro que el principal.' },
            { key: 'navbarBg',      label: 'Navbar',                 icon: 'ph-navigation-arrow',  desc: 'Fondo de la barra de navegación superior con el logo, búsqueda y carrito. Acepta transparencia con rgba().' },
            { key: 'footerBg',      label: 'Footer',                 icon: 'ph-layout',            desc: 'Fondo del pie de página donde aparecen las redes sociales, links legales y acceso al admin.' },
            { key: 'textColor',     label: 'Texto principal',        icon: 'ph-text-aa',           desc: 'Color de todos los títulos, nombres de productos y textos importantes. Asegúrate de que tenga buen contraste con el fondo principal.' },
            { key: 'textSecondary', label: 'Texto secundario',       icon: 'ph-text-a',            desc: 'Color de textos de menor jerarquía: precios secundarios, descripciones cortas, etiquetas de categoría, metadatos.' },
            { key: 'accentColor',   label: 'Botones / Acento',       icon: 'ph-star',              desc: 'El color más importante del sistema. Se usa en todos los botones de acción (Pedir, Confirmar), badges de stock, bordes activos y elementos destacados.' },
            { key: 'accentHover',   label: 'Hover de botones',       icon: 'ph-cursor-click',      desc: 'Color que toman los botones al pasar el cursor encima. Normalmente es el color de acento un poco más oscuro para dar sensación de presión.' },
            { key: 'linkColor',     label: 'Color de enlaces',       icon: 'ph-link',              desc: 'Color de los hipervínculos en texto y del link de admin en el footer. Generalmente igual al color de acento.' },
            { key: 'surfaceColor',  label: 'Superficie',             icon: 'ph-cards',             desc: 'Fondo de paneles flotantes, cajas de información y contenedores elevados. Debe ser ligeramente más claro que el fondo principal para crear profundidad.' },
            { key: 'cardBg',        label: 'Fondo de cards',         icon: 'ph-stack',             desc: 'Fondo específico de las tarjetas de producto en el catálogo. Afecta directamente cómo se ve cada drop en la grilla.' },
            { key: 'modalBg',       label: 'Fondo de modales',       icon: 'ph-browser',           desc: 'Fondo del QuickView (modal de detalle de producto), modal de confirmación de pedido y otros popups. Debe tener buen contraste con el texto.' },
            { key: 'borderColor',   label: 'Bordes principales',     icon: 'ph-frame-corners',     desc: 'Color de los bordes visibles en cards, inputs, separadores de sección y contornos de tarjetas. Define la separación visual entre elementos.' },
            { key: 'borderSubtle',  label: 'Bordes sutiles',         icon: 'ph-minus',             desc: 'Bordes más finos y discretos usados en divisores internos, separadores de listas y elementos de bajo contraste. Suele ser casi igual al fondo.' },
            { key: 'surfaceHover',  label: 'Hover de superficie',    icon: 'ph-hand-pointing',     desc: 'Color que toma una card o superficie al pasar el cursor encima. Crea retroalimentación visual al cliente al explorar el catálogo.' },
            { key: 'interactive',   label: 'Elementos interactivos', icon: 'ph-cursor',            desc: 'Color de íconos activos, indicadores de selección, tabs activos y cualquier elemento que cambia con la interacción del usuario.' },
            // ── SECCIÓN RASTREO — configurables por temporada ──
            { key: 'trackerBg',        label: 'ðŸŽ¯ Tracker — Fondo',       icon: 'ph-package',       desc: 'Color de fondo de la sección "¿Tienes un pedido?". Cámbialo por temporada (ej. dorado en Navidad, verde en verano).' },
            { key: 'trackerAccent',    label: 'ðŸŽ¯ Tracker — Acento',      icon: 'ph-sparkle',       desc: 'Color del borde de luz superior y del botón de rastreo al hacer hover. Normalmente igual al acento principal.' },
            { key: 'trackerBtnBg',     label: 'ðŸŽ¯ Tracker — Fondo botón', icon: 'ph-cursor-click',  desc: 'Fondo del botón "Rastrear" en estado normal (antes del hover). Usa rgba() para transparencia, ej. rgba(255,0,0,0.10).' },
            { key: 'trackerBtnText',   label: 'ðŸŽ¯ Tracker — Texto botón', icon: 'ph-text-aa',       desc: 'Color del texto e ícono dentro del botón de rastreo en estado normal.' },
            { key: 'trackerLabel',     label: 'ðŸŽ¯ Tracker — Etiqueta',    icon: 'ph-tag',           desc: 'Color del texto "¿Tienes un pedido?" que aparece junto al ícono. Suele ser un gris suave.' },
            { key: 'trackerText',      label: 'ðŸŽ¯ Tracker — Texto input', icon: 'ph-keyboard',      desc: 'Color del texto que escribe el cliente en el campo del código de pedido.' },
        ];
        // Campos que admiten rgba (no pueden usar input[type=color])
        const rgbaFields = new Set(['trackerBtnBg','trackerBtnBorder']);

        // Insertar separador antes del primer campo de tracker
        let trackerHeaderAdded = false;
        pickerGrid.innerHTML = fields.map(f => {
            const savedVal = this._currentThemeDraft[f.key];
            const isRgbaField = rgbaFields.has(f.key);
            // Valor mostrado: usar lo guardado, o default limpio
            const displayVal = savedVal != null ? savedVal
                : (isRgbaField ? (f.key === 'trackerBtnBg' ? 'rgba(255,0,0,0.10)' : 'rgba(255,0,0,0.28)') : '#000000');
            const isRgba = typeof displayVal === 'string' && displayVal.trim().startsWith('rgba');
            // Para el color picker nativo, siempre necesitamos hex
            const hexForPicker = (!isRgba && typeof displayVal === 'string' && displayVal.startsWith('#'))
                ? displayVal.substring(0, 7) : '#FF0000';
            const isTracker = f.key.startsWith('tracker');
            let prefix = '';
            if (isTracker && !trackerHeaderAdded) {
                trackerHeaderAdded = true;
                prefix = `<div style="display:flex;align-items:center;gap:0.75rem;margin-top:0.75rem;margin-bottom:0.25rem;width:100%;">
                    <div style="flex:1;height:1px;background:rgba(255,0,0,0.2);"></div>
                    <span style="font-family:var(--font-h);font-size:0.65rem;font-weight:700;text-transform:uppercase;letter-spacing:2px;color:var(--accent,#FF0000);white-space:nowrap;">
                        <i class="ph ph-package"></i> &nbsp;Colores del Tracker — Configurables por temporada
                    </span>
                    <div style="flex:1;height:1px;background:rgba(255,0,0,0.2);"></div>
                </div>`;
            }

            // Para campos rgba: solo texto + swatch visual (sin input[type=color])
            const pickerHtml = isRgbaField
                ? `<div class="theme-swatch-wrap" title="Acepta rgba() — ej: rgba(255,0,0,0.10)">
                       <div id="theme-swatch-${f.key}" class="theme-swatch" style="background:${displayVal};"></div>
                   </div>
                   <input type="text" value="${displayVal}" id="theme-hex-${f.key}"
                       class="theme-hex-input" style="width:160px;"
                       oninput="AdminController._onHexInput('${f.key}', this.value)"
                       maxlength="40" placeholder="rgba(255,0,0,0.10)"
                       title="Acepta rgba() para transparencia, ej: rgba(255,0,0,0.10)">`
                : `<div class="theme-swatch-wrap">
                       <input type="color" value="${hexForPicker}" oninput="AdminController._onColorChange('${f.key}', this.value)">
                       <div id="theme-swatch-${f.key}" class="theme-swatch" style="background:${displayVal};"></div>
                   </div>
                   <input type="text" value="${displayVal}" id="theme-hex-${f.key}"
                       class="theme-hex-input"
                       oninput="AdminController._onHexInput('${f.key}', this.value)"
                       maxlength="9" placeholder="#000000">`;

            return prefix + `<div class="theme-picker-row${isTracker ? ' tracker-field' : ''}">
                <div class="theme-picker-row__info">
                    <i class="ph ${f.icon}" style="color:${isTracker ? 'var(--accent,#FF0000)' : '#888'};font-size:1rem;flex-shrink:0;"></i>
                    <div class="theme-picker-row__text">
                        <span class="theme-picker-label">${f.label}${isRgbaField ? ' <span class="theme-picker-rgba-badge">rgba</span>' : ''}</span>
                    </div>
                    <div class="theme-picker-row__controls">
                        ${pickerHtml}
                    </div>
                </div>
                ${f.desc ? `<span class="color-picker-desc">${f.desc}</span>` : ''}
            </div>`;
        }).join('');

        this._renderThemePreview();
    },

    _onColorChange(key, value) {
        if (!this._currentThemeDraft) this._currentThemeDraft = {};
        this._currentThemeDraft[key] = value;
        const swatch = document.getElementById(`theme-swatch-${key}`);
        const hexInp = document.getElementById(`theme-hex-${key}`);
        if (swatch) swatch.style.background = value;
        if (hexInp) hexInp.value = value;
        this._applyThemeDraftLive();
        this._renderModeToggle();
        this._renderThemePreview();
    },

    _onHexInput(key, value) {
        // Acepta rgba() para campos de tracker y hex para el resto
        const isRgba = value.trim().startsWith('rgba') || value.trim().startsWith('rgb');
        if (!isRgba) {
            if (!value.startsWith('#')) value = '#' + value.replace('#','');
            if (!/^#[0-9a-fA-F]{6}$/.test(value)) return;
        }
        if (!this._currentThemeDraft) this._currentThemeDraft = {};
        this._currentThemeDraft[key] = value;
        const swatch = document.getElementById(`theme-swatch-${key}`);
        if (swatch) swatch.style.background = value;
        this._applyThemeDraftLive();
        this._renderModeToggle();
        this._renderThemePreview();
    },

    _applyPreset(presetId) {
        const preset = this._THEME_PRESETS.find(p => p.id === presetId);
        if (!preset) return;
        const theme = preset.theme ? { ...preset.theme, presetId } : { ...this._THEME_DEFAULTS, presetId };
        this._currentThemeDraft = theme;
        // Re-render pickers with new values
        this._renderThemeManager();
        this._applyThemeDraftLive();
        AdminUI.showToast(`Preset "${preset.name}" aplicado. Guarda para conservarlo.`, 'success');
    },

    // Apply draft to admin panel live (doesn't save)
    _applyThemeDraftLive() {
        function _adjustLightness(hex, delta) {
            const h = hex.replace('#','');
            if (!/^[0-9a-f]{6}$/i.test(h)) return hex;
            let r = parseInt(h.slice(0,2),16)/255;
            let g = parseInt(h.slice(2,4),16)/255;
            let b = parseInt(h.slice(4,6),16)/255;
            r = Math.max(0,Math.min(1,r+delta));
            g = Math.max(0,Math.min(1,g+delta));
            b = Math.max(0,Math.min(1,b+delta));
            return '#'+[r,g,b].map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');
        }
        const t = this._currentThemeDraft || this._THEME_DEFAULTS;
        const r = document.documentElement.style;
        r.setProperty('--accent',         t.accentColor  || '#FF0000');
        // Note: admin uses --accent, client uses --accent-color
        r.setProperty('--accent-color',   t.accentColor  || '#FF0000');
        r.setProperty('--bg-color',       t.bgColor      || '#000000');
        r.setProperty('--bg-secondary',   t.bgSecondary  || '#0a0a0a');
        r.setProperty('--text-color',     t.textColor    || '#FFFFFF');
        r.setProperty('--text-secondary', t.textSecondary|| '#888888');
        r.setProperty('--accent-hover',   t.accentHover  || '#CC0000');
        r.setProperty('--surface-color',  t.surfaceColor || '#111111');
        r.setProperty('--surface-hover',  t.surfaceHover || '#1A1A1A');
        r.setProperty('--card-bg',        t.cardBg       || '#111111');
        r.setProperty('--modal-bg',       t.modalBg      || '#0d0d0d');
        r.setProperty('--navbar-bg',      t.navbarBg     || '#000000');
        r.setProperty('--footer-bg',      t.footerBg     || '#050505');
        r.setProperty('--border-color',   t.borderColor  || '#222222');
        r.setProperty('--border-subtle',  t.borderSubtle || '#1a1a1a');
        r.setProperty('--link-color',     t.linkColor    || '#FF0000');
        r.setProperty('--interactive',    t.interactive  || '#FF0000');
        r.setProperty('--border',         t.borderSubtle || '#1a1a1a');
        // ── Admin panel namespace bridge (admin.css usa --bg/--surface/--text, no --bg-color/etc.) ──
        r.setProperty('--bg',             t.bgColor      || '#050505');
        r.setProperty('--bg-2',           t.bgSecondary  || '#0a0a0a');
        r.setProperty('--surface',        t.surfaceColor || '#111111');
        r.setProperty('--surface-2',      t.surfaceHover || '#161616');
        r.setProperty('--surface-3',      t.cardBg       || '#1c1c1c');
        r.setProperty('--text',           t.textColor    || '#e8e8e8');
        r.setProperty('--text-2',         t.textSecondary|| '#888888');
        r.setProperty('--text-3',         t.textSecondary? _adjustLightness(t.textSecondary, -0.15) : '#444444');
        r.setProperty('--border-2',       t.borderColor  || '#2a2a2a');
        r.setProperty('--border-3',       t.borderColor  ? _adjustLightness(t.borderColor, 0.1) : '#383838');
        r.setProperty('--bs-body-bg',     t.bgColor      || '#050505');
        r.setProperty('--bs-body-color',  t.textColor    || '#e8e8e8');
        r.setProperty('--bs-border-color',t.borderSubtle || '#1e1e1e');
        // ── Tracker vars ──
        r.setProperty('--fs-tracker-bg',          t.trackerBg       || '#060606');
        r.setProperty('--fs-tracker-accent',      t.trackerAccent   || t.accentColor || '#FF0000');
        r.setProperty('--fs-tracker-btn-bg',      t.trackerBtnBg    || 'rgba(255,0,0,0.10)');
        r.setProperty('--fs-tracker-btn-text',    t.trackerBtnText  || '#dd2222');
        r.setProperty('--fs-tracker-btn-border',  t.trackerBtnBorder|| 'rgba(255,0,0,0.28)');
        r.setProperty('--fs-tracker-label',       t.trackerLabel    || '#999999');
        r.setProperty('--fs-tracker-text',        t.trackerText     || '#ffffff');
        // ── accent-rgb helper ──
        const _hex = (t.accentColor || '#FF0000').replace('#','');
        if (/^[0-9A-Fa-f]{6}$/.test(_hex)) {
            r.setProperty('--accent-rgb', `${parseInt(_hex.slice(0,2),16)},${parseInt(_hex.slice(2,4),16)},${parseInt(_hex.slice(4,6),16)}`);
        }
        // ── Admin custom color overrides ──
        if (t.sidebarBg)   r.setProperty('--sidebar-bg',   t.sidebarBg);
        if (t.dashboardBg) r.setProperty('--dashboard-bg', t.dashboardBg);
        if (t.tableBg)     r.setProperty('--table-bg',     t.tableBg);
        if (t.formBg)      r.setProperty('--form-bg',      t.formBg);
        if (t.formBorder)  r.setProperty('--form-border',  t.formBorder);
        // ── Mode toggle on documentElement ──
        const _hex2 = (t.bgColor || '#000000').replace('#','');
        const _lum = /^[0-9A-Fa-f]{6}$/.test(_hex2)
            ? (0.299*parseInt(_hex2.slice(0,2),16) + 0.587*parseInt(_hex2.slice(2,4),16) + 0.114*parseInt(_hex2.slice(4,6),16)) / 255
            : 0;
        document.documentElement.setAttribute('data-theme', _lum > 0.5 ? 'light' : 'dark');
        // ── Sync localStorage cache so storefront gets the update next visit ──
        try {
            localStorage.setItem('fs_cached_theme', JSON.stringify(t));
        } catch(e) {}
    },

    _renderThemePreview() {
        const preview = document.getElementById('theme-preview-box');
        if (!preview || !this._currentThemeDraft) return;
        const t = this._currentThemeDraft;
        preview.innerHTML = `
        <div style="background:${t.navbarBg||'#000'};padding:0.7rem 1.2rem;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid ${t.borderColor||'#222'};">
            <span style="font-family:'Outfit',sans-serif;font-weight:900;font-size:1rem;color:${t.textColor||'#fff'};">Fake<span style="color:${t.accentColor||'#f00'}">Style</span>.</span>
            <div style="display:flex;gap:0.5rem;">
                <span style="background:${t.accentColor||'#f00'};color:#fff;padding:0.3rem 0.8rem;border-radius:4px;font-size:0.72rem;font-weight:700;">PEDIDO</span>
            </div>
        </div>
        <div style="background:${t.bgColor||'#000'};padding:1rem;display:flex;gap:0.8rem;flex-wrap:wrap;">
            ${[1,2,3].map(()=>`
            <div style="flex:1;min-width:120px;background:${t.cardBg||'#111'};border:1px solid ${t.borderColor||'#222'};border-radius:8px;overflow:hidden;">
                <div style="height:70px;background:${t.surfaceColor||'#111'};display:flex;align-items:center;justify-content:center;">
                    <i class="ph ph-t-shirt" style="font-size:2rem;color:${t.textSecondary||'#888'};"></i>
                </div>
                <div style="padding:0.6rem;">
                    <div style="font-size:0.68rem;color:${t.accentColor||'#f00'};font-weight:700;text-transform:uppercase;margin-bottom:0.2rem;">Oversize</div>
                    <div style="font-size:0.82rem;color:${t.textColor||'#fff'};font-weight:700;margin-bottom:0.3rem;">Drop X</div>
                    <div style="font-size:0.9rem;font-weight:900;color:${t.textColor||'#fff'};">$25.00</div>
                    <div style="margin-top:0.4rem;background:${t.accentColor||'#f00'};color:#fff;text-align:center;padding:0.3rem;border-radius:4px;font-size:0.68rem;font-weight:700;">PEDIR AHORA</div>
                </div>
            </div>`).join('')}
        </div>
        <div style="background:${t.footerBg||'#050505'};padding:0.7rem 1.2rem;border-top:1px solid ${t.borderSubtle||'#1a1a1a'};text-align:center;">
            <span style="font-size:0.7rem;color:${t.textSecondary||'#888'};">© 2025 FakeStyle — Streetwear &amp; Oversize</span>
        </div>`;
    },

    saveTheme() {
        if (!this.data.system) this.data.system = {};
        this.data.system.theme = { ...this._currentThemeDraft };
        // Sync to localStorage immediately so the storefront gets the update
        // without needing to fetch the API on next visit
        try {
            localStorage.setItem('fs_cached_theme', JSON.stringify(this._currentThemeDraft));
        } catch(e) {}
        const btn = document.querySelector('button[onclick*="saveTheme"]');
        AdminUI.setLoading(btn, true, 'Guardando...');
        this.saveData(true, btn);
        AdminUI.showToast('Tema guardado y aplicado a la tienda.', 'success');
    },

    resetTheme() {
        AdminUI.showConfirm(
            'Restaurar Tema',
            '¿Restablecer todos los colores al diseño original de FakeStyle?',
            async () => {
                if (!this.data.system) this.data.system = {};
                this.data.system.theme = { ...this._THEME_DEFAULTS, presetId: 'default' };
                this._currentThemeDraft = { ...this._THEME_DEFAULTS, presetId: 'default' };
                this._applyThemeDraftLive();
                this._renderThemeManager();
                const ok = await this.saveData(false);
                if (ok) AdminUI.showToast('Tema restaurado al predeterminado.', 'success');
            },
            'Restaurar',
            '#FF8C00'
        );
    },

    // ── CUSTOM PRESETS ────────────────────────────────────────────
    _saveCurrentAsPreset() {
        AdminUI.showPromptModal(
            'Nuevo Preset de Tema',
            'Ej: Campaña Verano, Drop Navidad, Rebajas...',
            async (name) => {
                if (!name || !name.trim()) return;
                if (!this.data.system) this.data.system = {};
                if (!this.data.system.customPresets) this.data.system.customPresets = [];
                const preset = {
                    id: 'custom_' + Date.now(),
                    name: name.trim(),
                    emoji: 'ðŸŽ¨',
                    theme: { ...this._currentThemeDraft }
                };
                this.data.system.customPresets.push(preset);
                const ok = await this.saveData(false);
                if (ok) {
                    this._renderThemeManager();
                    AdminUI.showToast(`Preset "${name.trim()}" guardado.`, 'success');
                }
            }
        );
    },

    _applyCustomPreset(idx) {
        const cp = (this.data.system?.customPresets || [])[idx];
        if (!cp) return;
        this._currentThemeDraft = { ...this._THEME_DEFAULTS, ...cp.theme, presetId: cp.id };
        this._applyThemeDraftLive();
        this._renderThemeManager();
        AdminUI.showToast(`Preset "${cp.name}" aplicado. Guarda para conservarlo.`, 'success');
    },

    _deleteCustomPreset(idx) {
        const cp = (this.data.system?.customPresets || [])[idx];
        if (!cp) return;
        AdminUI.showConfirm(`¿Eliminar preset "${cp.name}"?`, 'Esta acción es permanente.', async () => {
            this.data.system.customPresets.splice(idx, 1);
            const ok = await this.saveData(false);
            if (ok) {
                this._renderThemeManager();
                AdminUI.showToast('Preset eliminado.', 'warning');
            }
        });
    },

    _renameCustomPreset(idx) {
        const cp = (this.data.system?.customPresets || [])[idx];
        if (!cp) return;
        AdminUI.showPromptModal(`Renombrar preset "${cp.name}"`, 'Nuevo nombre...', async (name) => {
            if (!name || !name.trim()) return;
            this.data.system.customPresets[idx].name = name.trim();
            const ok = await this.saveData(false);
            if (ok) {
                this._renderThemeManager();
                AdminUI.showToast(`Preset renombrado a "${name.trim()}".`, 'success');
            }
        });
    },

    _duplicatePreset(presetId) {
        const preset = this._THEME_PRESETS.find(p => p.id === presetId);
        if (!preset) return;
        const theme = preset.theme ? { ...preset.theme } : { ...this._THEME_DEFAULTS };
        AdminUI.showPromptModal(`Duplicar "${preset.name}"`, 'Nombre para la copia...', async (name) => {
            if (!name || !name.trim()) return;
            if (!this.data.system) this.data.system = {};
            if (!this.data.system.customPresets) this.data.system.customPresets = [];
            this.data.system.customPresets.push({ id: 'custom_' + Date.now(), name: name.trim(), emoji: 'ðŸŽ¨', theme });
            const ok = await this.saveData(false);
            if (ok) {
                this._renderThemeManager();
                AdminUI.showToast(`Preset "${name.trim()}" creado.`, 'success');
            }
        });
    },

    // ── BACKUPS ───────────────────────────────────────────────────

    /** Carga el historial de backups desde el servidor (api/backup.php) */
    async loadBackupHistory() {
        const tbody = document.getElementById('backups-table-body');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="4" class="table-empty-state"><i class="ph ph-spinner"></i> Cargando...</td></tr>';

        try {
            const res  = await fetch('api/backup.php?action=list', {
                credentials: 'include',
                headers: { 'X-CSRF-Token': this._csrfToken || '' }
            });
            const data = await res.json();

            if (!data.success || !data.backups.length) {
                tbody.innerHTML = '<tr><td colspan="4" class="table-empty-state"><i class="ph ph-database"></i> Sin backups generados todavía.</td></tr>';
                return;
            }

            // Actualizar último backup en la tarjeta de info
            const lastEl = document.getElementById('backup-last-date');
            if (lastEl && data.backups[0]) lastEl.textContent = 'Último backup: ' + data.backups[0].date;

            tbody.innerHTML = data.backups.map(b => `
                <tr>
                    <td><i class="ph ph-clock" style="color:#555;margin-right:4px;"></i>${b.date}</td>
                    <td style="font-family:monospace;font-size:0.82rem;color:#aaa;">${b.filename}</td>
                    <td><span class="status-badge active">${b.size}</span></td>
                    <td>
                        <button class="btn-icon btn-delete" onclick="AdminController.deleteBackupRecord(${b.id})" title="Eliminar registro">
                            <i class="ph ph-trash"></i>
                        </button>
                    </td>
                </tr>`).join('');
        } catch (err) {
            tbody.innerHTML = '<tr><td colspan="4" class="table-empty-state" style="color:#FF4444;">Error al cargar historial.</td></tr>';
        }
    },

    /** Mantener compatibilidad con el llamado original de renderAll() */
    renderBackups() {
        this.loadBackupHistory();
    },

    /** Elimina un registro del historial de backups */
    async deleteBackupRecord(id) {
        AdminUI.showConfirm(
            'Eliminar registro',
            'Se eliminará este registro del historial (y el archivo .sql del servidor si existe).',
            async () => {
                try {
                    const res  = await fetch('api/backup.php?action=delete', {
                        method: 'POST',
                        credentials: 'include',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-CSRF-Token': this._csrfToken || ''
                        },
                        body: JSON.stringify({ id })
                    });
                    const data = await res.json();
                    if (data.success) {
                        AdminUI.showToast('Registro eliminado.', 'success');
                        this.loadBackupHistory();
                    } else {
                        AdminUI.showAlert('Error', data.message, 'error');
                    }
                } catch (e) {
                    AdminUI.showAlert('Error', 'No se pudo eliminar el registro.', 'error');
                }
            }
        );
    },

    // ── DESCUENTOS ────────────────────────────────────────────────
    renderDiscounts() {
        const tbody = document.getElementById('discounts-table-body');
        if (!tbody) return;
        tbody.innerHTML = '';
        const codes = this.data.discountCodes || [];
        if (!codes.length) {
            tbody.innerHTML = `<tr><td colspan="7" class="table-empty-state"><i class="ph ph-tag"></i> Sin códigos de descuento.</td></tr>`;
            return;
        }
        codes.forEach((dc, i) => {
            const now       = new Date();
            const expDate   = dc.expiresAt ? new Date(dc.expiresAt) : null;
            const isExpired = expDate && expDate < now;
            const usageStr  = dc.maxUses > 0 ? `${dc.usedCount||0} / ${dc.maxUses}` : `${dc.usedCount||0} / ∞`;
            const stBadge   = !dc.active   ? '<span class="status-badge inactive">Inactivo</span>'
                            : isExpired    ? '<span class="status-badge soldout">Expirado</span>'
                            : '<span class="status-badge active">Activo</span>';
            tbody.innerHTML += `<tr>
                <td><span class="discount-code-cell">${dc.code}</span></td>
                <td><span class="badge badge-active" style="font-size:0.85rem;">${dc.percentage}%</span></td>
                <td>${dc.campaign || '<span class="form-hint">—</span>'}</td>
                <td>${dc.expiresAt ? dc.expiresAt : '<span class="form-hint">Sin expiración</span>'}</td>
                <td>${usageStr}</td>
                <td>${stBadge}</td>
                <td>
                    <button class="btn-icon" onclick="AdminController.openDiscountModal(${i})" title="Editar"><i class="ph ph-pencil"></i></button>
                    <button class="btn-icon ${dc.active?'btn-info':'btn-view'}" onclick="AdminController.toggleDiscount(${i})" title="${dc.active?'Desactivar':'Activar'}">
                        <i class="ph ph-${dc.active?'pause-circle':'play-circle'}"></i>
                    </button>
                    <button class="btn-icon btn-delete" onclick="AdminController.deleteDiscount(${i})" title="Eliminar"><i class="ph ph-trash"></i></button>
                </td>
            </tr>`;
        });
    },

    // ── CRUD DESCUENTOS ───────────────────────────────────────────
    openDiscountModal(idx = null) {
        document.getElementById('discount-form').reset();
        document.getElementById('discount-id').value = idx !== null ? idx : '';
        document.getElementById('discount-modal-title').innerHTML = idx !== null
            ? '<i class="ph ph-pencil"></i> Editar Código'
            : '<i class="ph ph-tag"></i> Nuevo Código de Descuento';

        if (idx !== null) {
            const dc = this.data.discountCodes[idx];
            if (dc) {
                document.getElementById('discount-code').value      = dc.code;
                document.getElementById('discount-pct').value       = dc.percentage;
                document.getElementById('discount-expires').value   = dc.expiresAt   || '';
                document.getElementById('discount-max-uses').value  = dc.maxUses     || 0;
                document.getElementById('discount-campaign').value  = dc.campaign    || '';
                document.getElementById('discount-active').checked  = dc.active !== false;
            }
        } else {
            document.getElementById('discount-active').checked = true;
        }
        AdminUI.openModal('discount-modal');
    },

    toggleDiscount(i) {
        const dc = this.data.discountCodes[i];
        if (!dc) return;
        const action = dc.active ? 'desactivar' : 'activar';
        AdminUI.showConfirm(`¿${action.charAt(0).toUpperCase()+action.slice(1)} código?`, `¿Deseas ${action} el código "${dc.code}"?`, async () => {
            dc.active = !dc.active;
            this.renderAll();
            const ok = await this.saveData(false);
            if (ok) AdminUI.showToast(`Código "${dc.code}" ${dc.active ? 'activado' : 'desactivado'}.`, dc.active ? 'success' : 'warning');
        });
    },

    deleteDiscount(i) {
        const dc = this.data.discountCodes[i];
        AdminUI.showConfirm(`¿Eliminar código "${dc?.code}"?`, 'Esta acción es permanente y no se puede deshacer.', async () => {
            this.data.discountCodes.splice(i, 1);
            this.renderAll();
            const ok = await this.saveData(false);
            if (ok) AdminUI.showToast('Código de descuento eliminado.', 'warning');
        });
    },

    // ── CRUD DROPS ────────────────────────────────────────────────
    deleteDrop(id) {
        const p = this.data.products.find(x => x.id == id);
        AdminUI.showConfirm(`¿Eliminar "${p?.name}"?`, 'Esta acción es permanente. El producto dejará de aparecer en la tienda.', async () => {
            this.data.products = this.data.products.filter(p => p.id !== id);
            this.renderAll();
            const ok = await this.saveData(false);
            if (ok) AdminUI.showToast('Drop eliminado.', 'warning');
        }, 'Eliminar', '#FF3333');
    },

    deleteCategory(i) {
        const c = this.data.categories[i];
        AdminUI.showConfirm(`¿Eliminar categoría "${c?.name}"?`, 'Los drops asociados quedarán sin categoría.', async () => {
            this.data.categories.splice(i, 1);
            this.renderAll();
            const ok = await this.saveData(false);
            if (ok) AdminUI.showToast('Categoría eliminada.', 'warning');
        });
    },

    deleteSlider(i) {
        AdminUI.showConfirm('¿Eliminar slider?', 'Este banner será removido del carrusel de la tienda.', async () => {
            this.data.sliders.splice(i, 1);
            this.renderAll();
            const ok = await this.saveData(false);
            if (ok) AdminUI.showToast('Slider eliminado.', 'warning');
        });
    },

    // BUG FIX: busca por o.id, no por índice del array
    deleteOrder(orderId) {
        AdminUI.showConfirm(`¿Eliminar pedido #${orderId}?`, 'Se borrará el registro permanentemente.', async () => {
            this.data.orders = this.data.orders.filter(o => String(o.id) !== String(orderId));
            this.renderAll();
            const ok = await this.saveData(false);
            if (ok) AdminUI.showToast('Pedido eliminado.', 'warning');
        });
    },

    openOrderDetail(orderId) {
        const o = this.data.orders.find(ord => String(ord.id) === String(orderId));
        if (!o) return;
        const p = (this.data.products || []).find(pr => String(pr.id) === String(o.productId));
        const statusColors = window.FS_CONSTANTS?.STATUS_COLORS || { 'Pendiente':'#FFCC00', 'Preparando':'#FF8C00', 'Enviado':'#00AAFF', 'Entregado':'#00CC66', 'Cancelado':'#FF3333' };
        const statusIcons  = window.FS_CONSTANTS?.STATUS_ICONS || { 'Pendiente':'\u23F3', 'Preparando':'\u{1F4E6}', 'Enviado':'\u{1F69A}', 'Entregado':'\u2705', 'Cancelado':'\u274C' };
        const sc = statusColors[o.status] || '#888';
        const si = statusIcons[o.status]  || '\u{1F4E6}';

        const row = (label, value, accent = false) =>
            `<div class="odm-row">
                <span class="odm-row-label">${label}</span>
                <span class="odm-row-value" style="${accent ? 'color:' + accent + ';font-weight:700;' : ''}">${value}</span>
            </div>`;

        const productImg = p?.img
            ? `<img src="${p.img}" class="table-img" style="width:56px;height:56px;" onerror="this.style.display='none'">`
            : '';

        const discountHtml = o.discountCode
            ? `<div class="alert-box alert-success" style="font-size:0.88rem;">
                <i class="ph ph-tag" style="color:#00CC66;"></i>
                <span style="color:#00CC66;font-weight:700;">${o.discountCode}</span>
                <span style="color:#555;">— ${o.discountPct||0}% OFF · Ahorro: <strong style="color:#00CC66;">$${parseFloat(o.discountSaved||0).toFixed(2)}</strong></span>
               </div>`
            : '';

        // ── Helper: bloque de specs del producto para el modal de pedido ──
        const buildProductSpecsBlock = (prod) => {
            if (!prod) return '';
            const specRows = [
                { icon: 'ph-t-shirt',     label: 'Material',   val: prod.material },
                { icon: 'ph-barbell',     label: 'Gramaje',    val: prod.gramaje  },
                { icon: 'ph-paint-brush', label: 'Acabado',    val: prod.acabado  },
                { icon: 'ph-map-pin',     label: 'Confección', val: prod.origen   },
                { icon: 'ph-drop',        label: 'Lavado',     val: prod.cuidado  },
            ].filter(s => s.val && s.val.trim());

            const sizesHtml = Array.isArray(prod.sizes) && prod.sizes.length
                ? prod.sizes.map(s => `<span class="admin-chip">${s}</span>`).join('')
                : '<em class="form-hint">No configuradas</em>';

            const getDot = (n, hex) => {
                if (hex && /^#[0-9A-Fa-f]{6}$/i.test(hex)) return hex.toLowerCase();
                const k = (n||'').toLowerCase(); return Object.entries(COLOR_MAP).find(([key])=>k.includes(key))?.[1]||'#555555';
            };
            const colorsHtml = Array.isArray(prod.colors) && prod.colors.length
                ? prod.colors.map(c => {
                    const co = typeof c === 'string' ? { name: c, obs: '', hex: '' } : { name: c.name||'', obs: c.obs||'', hex: c.hex||'' };
                    return `<div class="spec-color-row">
                        <span class="spec-color-dot" style="background:${getDot(co.name, co.hex)};"></span>
                        <strong>${co.name}</strong>
                        ${co.obs ? `<span class="form-hint"> — ${co.obs}</span>` : ''}
                    </div>`;
                }).join('')
                : '<em class="form-hint">No configurados</em>';

            const specsHtml = specRows.length
                ? specRows.map(s => `<div class="spec-row">
                    <i class="ph ${s.icon}"></i>
                    <strong>${s.label}:</strong>
                    <span>${s.val}</span>
                </div>`).join('')
                : '';

            const notasHtml = prod.specNotas
                ? `<div class="spec-notas-box">${prod.specNotas}</div>`
                : '';

            if (!specRows.length && !prod.specNotas && !Array.isArray(prod.sizes) && !Array.isArray(prod.colors)) return '';

            return `<div class="spec-block">
                <div class="spec-block-title"><i class="ph ph-clipboard-text"></i> Ficha del producto</div>
                <div class="spec-block-section">
                    <div class="spec-block-label"><i class="ph ph-ruler"></i> Tallas disponibles</div>
                    <div>${sizesHtml}</div>
                </div>
                <div class="spec-block-section">
                    <div class="spec-block-label"><i class="ph ph-palette"></i> Colores disponibles</div>
                    ${colorsHtml}
                </div>
                ${specRows.length ? `<div class="spec-block-section">
                    <div class="spec-block-label"><i class="ph ph-info"></i> Especificaciones</div>
                    ${specsHtml}
                </div>` : ''}
                ${notasHtml}
            </div>`;
        };

        document.getElementById('odm-id').textContent = '#' + o.id;
        document.getElementById('order-detail-body').innerHTML = `
            <!-- Producto(s) a preparar -->
            <div class="odm-section">
                <div class="odm-section-title"><i class="ph ph-t-shirt"></i> Producto${Array.isArray(o.itemsArray) && o.itemsArray.length > 1 ? 's a preparar (' + o.itemsArray.length + ')' : ' a preparar'}</div>
                ${Array.isArray(o.itemsArray) && o.itemsArray.length > 1
                    ? o.itemsArray.map(item => {
                        const ip = (this.data.products||[]).find(pr => String(pr.id) === String(item.productId));
                        const iImg = ip?.img ? `<img src="${ip.img}" class="table-img" style="width:48px;height:48px;" onerror="this.style.display='none'">` : '';
                        return `<div class="odm-product-row">
                            ${iImg}
                            <div class="odm-product-info">
                                <strong>${item.name}</strong>
                                <small>Talla: ${item.size||'—'} · Color: ${item.color||'—'} · ×${item.qty}</small>
                            </div>
                            <strong class="odm-product-price">$${((item.unitPrice||0)*item.qty).toFixed(2)}</strong>
                        </div>`;
                    }).join('')
                    : `<div class="odm-product-row">${productImg}
                        <div class="odm-product-info">
                            <strong>${o.items}</strong>
                            <small>Talla: ${o.size||'—'} · Color: ${o.color||'—'} · ×${o.quantity||1}</small>
                        </div></div>`
                }
            </div>
            ${buildProductSpecsBlock(p)}
            ${discountHtml}
            <!-- Datos de entrega -->
            <div class="odm-section">
                <div class="odm-section-title"><i class="ph ph-truck"></i> Datos de entrega</div>
                ${row('Cliente', o.customer)}
                ${row('Teléfono', o.phone || '—')}
                ${row('Fecha pedido', o.date)}
                ${row('Dirección', o.address || '—')}
                ${o.notes ? row('Observaciones', o.notes) : ''}
            </div>
            <!-- Pago y estado -->
            <div class="odm-section">
                <div class="odm-section-title"><i class="ph ph-hand-coins"></i> Pago y estado</div>
                ${row('Total a cobrar', '$' + parseFloat(o.total||0).toFixed(2), '#FF0000')}
                ${(o.shippingCost > 0)
                    ? row('Costo de envío', '$' + parseFloat(o.shippingCost).toFixed(2) + (o.shippingZone ? ' (Zona ' + o.shippingZone + ')' : ''), '#FFCC00')
                    : row('Costo de envío', 'GRATIS ðŸŽ', '#00CC66')
                }
                ${row('Método de pago', 'Contra entrega', '#00CC66')}
                ${row('Estado actual', si + ' ' + o.status, sc)}
            </div>
            <!-- Cambiar estado desde modal -->
            <div style="display:flex;align-items:center;gap:1rem;flex-wrap:wrap;">
                <label class="odm-row-label" style="white-space:nowrap;">Cambiar estado:</label>
                <select class="status-select" onchange="AdminController.changeOrderStatus('${o.id}', this.value); AdminUI.showToast('Estado actualizado.','success');"
                        style="border-color:${sc};color:${sc};">
                    <option value="Pendiente"  ${o.status==='Pendiente'?'selected':''}>⏳ Pendiente</option>
                    <option value="Preparando" ${o.status==='Preparando'?'selected':''}>\u{1F4E6} Preparando</option>
                    <option value="Enviado"    ${o.status==='Enviado'?'selected':''}>\u{1F69A} Enviado</option>
                    <option value="Entregado"  ${o.status==='Entregado'?'selected':''}>✅ Entregado</option>
                    <option value="Cancelado"  ${o.status==='Cancelado'?'selected':''}>❌ Cancelado</option>
                </select>
            </div>`;

        AdminUI.openModal('order-detail-modal');
    },

    // BUG FIX: busca por o.id, no por índice
    async changeOrderStatus(orderId, status) {
        const order = this.data.orders.find(o => String(o.id) === String(orderId));
        if (order) { order.status = status; const ok = await this.saveData(false); if (ok) AdminUI.showToast(`Pedido #${orderId} actualizado a "${status}".`, 'success'); }
    },

    generateBackup() {
        const btn    = document.getElementById('btn-generate-backup');
        const prog   = document.getElementById('backup-progress');
        const bar    = document.getElementById('backup-bar');
        const status = document.getElementById('backup-status-text');

        if (btn)    { btn.disabled = true; btn.innerHTML = '<i class="ph ph-circle-notch"></i> Generando...'; }
        if (prog)   prog.style.display = 'block';
        if (bar)    bar.style.width = '30%';
        if (status) status.textContent = 'Conectando con la base de datos...';

        let pct = 30;
        const ticker = setInterval(() => { pct = Math.min(pct + 8, 88); if (bar) bar.style.width = pct + '%'; }, 400);

        fetch('api/backup.php?action=download', {
            headers: { 'X-CSRF-Token': this._csrfToken || '' }
        })
        .then(res => {
            clearInterval(ticker);
            if (!res.ok) return res.json().then(d => { throw new Error(d.message || 'Error del servidor'); });
            if (bar)    bar.style.width = '100%';
            if (status) status.textContent = 'Listo. Descargando...';
            const cd       = res.headers.get('Content-Disposition') || '';
            const match    = cd.match(/filename="?([^"]+)"?/);
            const filename = match ? match[1] : 'fakestyle_backup.sql';
            return res.blob().then(blob => ({ blob, filename }));
        })
        .then(({ blob, filename }) => {
            const url = URL.createObjectURL(blob);
            const a   = document.createElement('a');
            a.href = url; a.download = filename;
            document.body.appendChild(a); a.click(); a.remove();
            URL.revokeObjectURL(url);
            AdminUI.showToast('\u2713 Backup generado: ' + filename, 'success');
            setTimeout(() => this.loadBackupHistory(), 800);
        })
        .catch(err => {
            clearInterval(ticker);
            AdminUI.showAlert('Error al generar backup', err.message || 'Error de conexión.', 'error');
        })
        .finally(() => {
            if (btn) { btn.disabled = false; btn.innerHTML = '<i class="ph ph-download-simple"></i> Descargar Backup .sql'; }
            setTimeout(() => { if (prog) prog.style.display = 'none'; if (bar) bar.style.width = '0%'; }, 2000);
        });
    },

    restoreBackup(event) {
        const file = event.target.files[0];
        if (!file) return;

        AdminUI.showConfirm(
            'âš ️ Restaurar Base de Datos MySQL',
            `Se restaurará la base de datos con:\n"${file.name}"\n\nEsta acción sobreescribe los datos actuales y NO se puede deshacer.`,
            async () => {
                const btn = document.querySelector('#view-backup .btn-primary[onclick*="backup-file"]');
                if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ph ph-circle-notch"></i> Restaurando...'; }

                const formData = new FormData();
                formData.append('sqlfile', file);

                try {
                    const res  = await fetch('api/backup.php?action=restore', {
                        method: 'POST',
                        credentials: 'include',
                        headers: { 'X-CSRF-Token': this._csrfToken || '' },
                        body: formData
                    });
                    const data = await res.json();

                    if (data.success) {
                        AdminUI.showAlert('\u2713 Restauración completada', data.message, 'success');
                        setTimeout(() => this.loadBackupHistory(), 800);
                    } else {
                        AdminUI.showAlert('Error en la restauración', data.message || 'No se pudo restaurar.', 'error');
                    }
                } catch (err) {
                    AdminUI.showAlert('Error de conexión', 'No se pudo contactar el servidor.', 'error');
                } finally {
                    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="ph ph-upload-simple"></i> Subir Archivo .sql'; }
                    event.target.value = '';
                }
            }
        );
    },

    // ── MODALES DE EDICIÓN ────────────────────────────────────────
    // ── Sizes helpers ────────────────────────────
    _editSizes: [],
    addSize() {
        const inp = document.getElementById('new-size-input');
        const val = (inp?.value || '').trim();
        if (!val) return;
        // Allow comma-separated input
        val.split(',').map(s => s.trim()).filter(Boolean).forEach(s => {
            if (!this._editSizes.includes(s)) this._editSizes.push(s);
        });
        if (inp) inp.value = '';
        this._renderSizesChips();
    },
    addSizePreset(preset) {
        preset.forEach(s => { if (!this._editSizes.includes(s)) this._editSizes.push(s); });
        this._renderSizesChips();
    },
    clearSizes() { this._editSizes = []; this._renderSizesChips(); },
    removeSize(idx) { this._editSizes.splice(idx, 1); this._renderSizesChips(); },
    _renderSizesChips() {
        const el = document.getElementById('sizes-chips');
        if (!el) return;
        el.innerHTML = this._editSizes.map((s, i) =>
            `<span class="admin-chip">${s}<button type="button" onclick="AdminController.removeSize(${i})" title="Quitar"><i class="ph ph-x"></i></button></span>`
        ).join('');
    },

    // ── Colors helpers ────────────────────────────
    _editColors: [], // [{name, obs}]
    addColor() {
        const nameEl   = document.getElementById('new-color-name');
        const obsEl    = document.getElementById('new-color-obs');
        const hexEl    = document.getElementById('new-color-hex-text');
        const name     = (nameEl?.value || '').trim();
        if (!name) { if (nameEl) { nameEl.style.borderColor = '#FF3333'; setTimeout(() => nameEl.style.borderColor = '', 1500); } return; }
        if (this._editColors.find(c => c.name.toLowerCase() === name.toLowerCase())) return;
        const rawHex = (hexEl?.value || '').trim();
        const hex    = /^#[0-9A-Fa-f]{6}$/.test(rawHex) ? rawHex.toLowerCase() : '';
        this._editColors.push({ name, obs: (obsEl?.value || '').trim(), hex });
        if (nameEl) nameEl.value = '';
        if (obsEl)  obsEl.value  = '';
        // Reset picker + text a neutro
        const pickerEl = document.getElementById('new-color-hex-picker');
        if (hexEl)    { hexEl.value   = '#555555'; }
        if (pickerEl) { pickerEl.value = '#555555'; }
        this._renderColorsList();
    },
    removeColor(idx) { this._editColors.splice(idx, 1); this._renderColorsList(); },

    // Sugerir HEX automáticamente al escribir el nombre del color
    // Mapa expandido sincronizado con _colorMap del cliente
    _suggestHexFromName(name) {
        const key = (name || '').toLowerCase().trim();
        if (!key) return;
        // Buscar coincidencia exacta primero, luego parcial
        let hex = COLOR_MAP[key];
        if (!hex) {
            const match = Object.entries(COLOR_MAP).find(([k]) => key.includes(k) || k.includes(key));
            if (match) hex = match[1];
        }
        if (!hex) return;
        const pickerEl = document.getElementById('new-color-hex-picker');
        const hexEl    = document.getElementById('new-color-hex-text');
        if (pickerEl) pickerEl.value = hex;
        if (hexEl)    hexEl.value    = hex;
    },

    _renderColorsList() {
        const el = document.getElementById('colors-list');
        if (!el) return;
        if (!this._editColors.length) {
            el.innerHTML = '<p class="form-hint" style="padding:0.3rem 0;"><i class="ph ph-palette"></i> Sin colores — el cliente verá los colores por defecto del sistema.</p>';
            return;
        }
        const resolveDot = (c) => {
            if (c.hex && /^#[0-9A-Fa-f]{6}$/i.test(c.hex)) return c.hex.toLowerCase();
            const key = (c.name || '').toLowerCase();
            return Object.entries(COLOR_MAP).find(([k]) => key.includes(k))?.[1] || '#555555';
        };
        el.innerHTML = this._editColors.map((c, i) => {
            const dot      = resolveDot(c);
            const hasHex   = c.hex && /^#[0-9A-Fa-f]{6}$/i.test(c.hex);
            const obsText  = c.obs ? c.obs : '<em>Sin observación</em>';
            const hexLabel = hasHex
                ? `<span class="admin-color-hex">${c.hex.toLowerCase()}</span>`
                : `<span class="admin-color-hex muted">auto</span>`;
            // Fix 1 — picker se inicializa con dot real del color (no #555555 fijo)
            return `<div class="admin-color-row">
                <span class="admin-color-dot" style="background:${dot};"></span>
                <span class="admin-color-name">${c.name}</span>
                ${hexLabel}
                <input type="color" value="${dot}" title="Editar HEX de ${c.name}"
                    class="admin-color-picker"
                    oninput="AdminController._updateColorHex(${i}, this.value)">
                <span class="admin-color-obs">${obsText}</span>
                <button type="button" class="btn-icon btn-delete" onclick="AdminController.removeColor(${i})" title="Quitar color"><i class="ph ph-x-circle"></i></button>
            </div>`;
        }).join('');
    },

    // Fix 2 — _updateColorHex actualiza array Y refresca dot + label + picker inline
    _updateColorHex(idx, hexValue) {
        if (!this._editColors[idx]) return;
        const hex = hexValue.toLowerCase();
        this._editColors[idx].hex = hex;
        const rows = document.querySelectorAll('#colors-list .admin-color-row');
        if (!rows[idx]) return;
        const dot    = rows[idx].querySelector('.admin-color-dot');
        const label  = rows[idx].querySelector('span[style*="monospace"]');
        const picker = rows[idx].querySelector('input[type="color"]');
        if (dot)    dot.style.background = hex;
        if (picker) picker.value         = hex;
        if (label)  { label.textContent  = hex; label.style.color = '#555'; }
    },

    // ── FICHA COMPLETA DEL DROP (para producción/empleados) ───────
    openDropProductDetail(productId) {
        const p = this.data.products.find(x => String(x.id) === String(productId));
        if (!p) return;

        // Pedidos de este producto
        const productOrders = (this.data.orders || []).filter(o => {
            if (Array.isArray(o.itemsArray)) return o.itemsArray.some(i => String(i.productId) === String(p.id));
            return String(o.productId) === String(p.id);
        });
        const pendingOrders = productOrders.filter(o => o.status === 'Pendiente' || o.status === 'Preparando');

        const getDot = (n, hex) => {
            if (hex && /^#[0-9A-Fa-f]{6}$/i.test(hex)) return hex.toLowerCase();
            const k = (n||'').toLowerCase(); return Object.entries(COLOR_MAP).find(([key])=>k.includes(key))?.[1]||'#555555';
        };

        const sizesHtml = Array.isArray(p.sizes) && p.sizes.length
            ? p.sizes.map(s => `<span class="admin-chip">${s}</span>`).join('')
            : '<em class="form-hint">No configuradas</em>';

        const colorsHtml = Array.isArray(p.colors) && p.colors.length
            ? p.colors.map(c => {
                const co = typeof c === 'string' ? {name:c,obs:'',hex:''} : {name:c.name||'',obs:c.obs||'',hex:c.hex||''};
                return `<div class="spec-color-row odm-variant">
                    <span class="spec-color-dot" style="width:13px;height:13px;background:${getDot(co.name, co.hex)};"></span>
                    <strong>${co.name}</strong>
                    ${co.obs ? `<span class="form-hint"> — ${co.obs}</span>` : ''}
                </div>`;
            }).join('')
            : '<em class="form-hint">No configurados</em>';

        const specItems = [
            {icon:'ph-t-shirt',     label:'Material',   val:p.material},
            {icon:'ph-barbell',     label:'Gramaje',    val:p.gramaje},
            {icon:'ph-paint-brush', label:'Acabado',    val:p.acabado},
            {icon:'ph-map-pin',     label:'Confección', val:p.origen},
            {icon:'ph-drop',        label:'Lavado',     val:p.cuidado},
        ].filter(s => s.val && s.val.trim());

        const specsHtml = specItems.length
            ? `<div class="spec-grid">` + specItems.map(s => `<div class="spec-card"><div class="spec-card-label"><i class="ph ${s.icon}"></i>${s.label}</div><div class="spec-card-val">${s.val}</div></div>`).join('') + `</div>` + (p.specNotas ? `<div class="spec-notas-box">${p.specNotas}</div>` : '')
            : `<em class="form-hint">Sin especificaciones técnicas configuradas</em>`;

        const ordersHtml = pendingOrders.length
            ? pendingOrders.map(o => {
                const items = Array.isArray(o.itemsArray)
                    ? o.itemsArray.filter(i => String(i.productId) === String(p.id))
                    : [{ name: o.items, size: o.size, color: o.color, qty: o.quantity || 1 }];
                return items.map(item => `
                    <div class="order-pending-row">
                        <div class="order-pending-info">
                            <div class="order-id">Pedido <strong>#${o.id}</strong> — ${o.customer}</div>
                            <div style="margin-top:0.2rem;"><span style="color:var(--text-2);font-size:0.85rem;font-weight:700;">${item.size||'—'}</span> / <span style="color:var(--text-2);font-size:0.85rem;">${item.color||'—'}</span> × <strong style="color:var(--text);">${item.qty}</strong></div>
                        </div>
                        <span style="font-size:0.72rem;padding:0.2rem 0.5rem;border-radius:20px;background:${o.status==='Pendiente'?'rgba(255,204,0,0.12)':'rgba(255,140,0,0.12)'};color:${o.status==='Pendiente'?'#FFCC00':'#FF8C00'};font-weight:700;">${o.status}</span>
                    </div>`).join('');
            }).join('')
            : `<p class="form-hint" style="padding:0.5rem 0;">Sin pedidos activos para este drop.</p>`;

        const modal = document.getElementById('drop-product-detail-modal');
        if (!modal) return;
        document.getElementById('dpdm-title').textContent = p.name;
        document.getElementById('dpdm-body').innerHTML = `
            <div style="display:flex;gap:1.2rem;align-items:flex-start;flex-wrap:wrap;">
                <img src="${p.img}" class="product-detail-img" onerror="this.style.display='none'">
                <div style="flex:1;min-width:200px;">
                    <div style="font-size:0.72rem;color:var(--text-3);text-transform:uppercase;letter-spacing:1px;font-weight:700;">${p.category} ${p.isLimited ? '<span style="color:#FF00FF;margin-left:0.5rem;">◆ Drop Limitado</span>' : ''}</div>
                    <div style="font-size:1.4rem;font-weight:900;color:var(--text);margin:0.3rem 0;">${p.name}</div>
                    <div style="color:var(--text-2);font-size:0.88rem;line-height:1.5;">${p.description||''}</div>
                    <div style="margin-top:0.5rem;display:flex;gap:1rem;flex-wrap:wrap;">
                        <span style="color:#FF0000;font-size:1.1rem;font-weight:900;">$${parseFloat(p.price).toFixed(2)}</span>
                        <span style="color:${(parseInt(p.stock)||0)<=0?'#FF3333':'#00CC66'};font-size:0.88rem;font-weight:700;">Stock: ${parseInt(p.stock)||0}</span>
                    </div>
                </div>
            </div>

            <div style="margin-top:1.2rem;">
                <div style="font-size:0.68rem;color:#555;text-transform:uppercase;letter-spacing:1px;font-weight:700;margin-bottom:0.5rem;"><i class="ph ph-ruler" style="color:var(--accent);"></i> Tallas disponibles</div>
                <div style="display:flex;flex-wrap:wrap;gap:0.35rem;">${sizesHtml}</div>
            </div>

            <div style="margin-top:1rem;">
                <div style="font-size:0.68rem;color:#555;text-transform:uppercase;letter-spacing:1px;font-weight:700;margin-bottom:0.5rem;"><i class="ph ph-palette" style="color:var(--accent);"></i> Colores disponibles</div>
                <div style="display:flex;flex-direction:column;gap:0.35rem;">${colorsHtml}</div>
            </div>

            <div style="margin-top:1rem;">
                <div style="font-size:0.68rem;color:#555;text-transform:uppercase;letter-spacing:1px;font-weight:700;margin-bottom:0.5rem;"><i class="ph ph-clipboard-text" style="color:var(--accent);"></i> Especificaciones técnicas</div>
                ${specsHtml}
            </div>

            <div style="margin-top:1rem;">
                <div style="font-size:0.68rem;color:#555;text-transform:uppercase;letter-spacing:1px;font-weight:700;margin-bottom:0.5rem;"><i class="ph ph-package" style="color:#FF8C00;"></i> Pedidos activos (Pendiente / Preparando)</div>
                <div style="display:flex;flex-direction:column;gap:0.35rem;">${ordersHtml}</div>
            </div>`;

        AdminUI.openModal('drop-product-detail-modal');
    },

    openDropModal(id = null) {
        document.getElementById('drop-form').reset();
        document.getElementById('drop-id').value = '';
        document.getElementById('drop-modal-title').innerText = id ? 'Editar Drop' : 'Agregar Drop';

        // Reset working arrays
        this._editSizes  = [];
        this._editColors = [];
        // Reset image preview
        const imgPWrap = document.getElementById('drop-img-preview-wrap');
        if (imgPWrap) imgPWrap.style.display = 'none';

        if (id) {
            const p = this.data.products.find(x => x.id == id);
            if (p) {
                document.getElementById('drop-id').value           = p.id;
                document.getElementById('drop-name').value         = p.name;
                document.getElementById('drop-category').value     = p.category;
                document.getElementById('drop-price').value        = p.price;
                document.getElementById('drop-stock').value        = p.stock || 0;
                document.getElementById('drop-is-limited').checked = p.isLimited || false;
                document.getElementById('drop-start').value        = p.startDate || '';
                document.getElementById('drop-end').value          = p.endDate   || '';
                document.getElementById('drop-status').value       = p.status    || 'Activo';
                document.getElementById('drop-desc').value         = p.description;
                // Load sizes
                this._editSizes  = Array.isArray(p.sizes)  ? [...p.sizes]  : [];
                // Load colors: support both legacy string array and new {name,obs,hex} array
                this._editColors = Array.isArray(p.colors)
                    ? p.colors.map(c => typeof c === 'string' ? { name: c, obs: '', hex: '' } : { name: c.name || '', obs: c.obs || '', hex: c.hex || '' })
                    : [];
                // Show existing image preview when editing
                const imgPreviewWrap = document.getElementById('drop-img-preview-wrap');
                const imgPreviewEl   = document.getElementById('drop-img-preview');
                if (p.img && imgPreviewWrap && imgPreviewEl) {
                    imgPreviewEl.src = p.img;
                    imgPreviewWrap.style.display = 'block';
                } else if (imgPreviewWrap) {
                    imgPreviewWrap.style.display = 'none';
                }
                // Load specs
                const setV = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
                setV('spec-material', p.material);
                setV('spec-gramaje',  p.gramaje);
                setV('spec-acabado',  p.acabado);
                setV('spec-origen',   p.origen);
                setV('spec-cuidado',  p.cuidado);
                setV('spec-notas',    p.specNotas);
            }
        }
        // Render chips/lists after DOM is ready
        setTimeout(() => { this._renderSizesChips(); this._renderColorsList(); }, 30);
        AdminUI.openModal('drop-modal');
    },

    openCategoryModal(name = null) {
        document.getElementById('category-form').reset();
        document.getElementById('category-old-name').value = '';
        document.getElementById('category-modal-title').innerText = name ? 'Editar Categoría' : 'Nueva Categoría';
        if (name) {
            const c = this.data.categories.find(x => x.name === name);
            if (c) {
                document.getElementById('category-old-name').value = c.name;
                document.getElementById('category-name').value     = c.name;
                document.getElementById('category-status').value   = c.status;
            }
        }
        AdminUI.openModal('category-modal');
    },

    // Abrir modal para CREAR slider nuevo (reset completo)
    openSliderNewModal() {
        document.getElementById('slider-edit-index').value  = '';
        document.getElementById('slider-modal-title').innerHTML = '<i class="ph ph-plus-circle"></i> Nuevo Slider';
        document.getElementById('slider-submit-label').textContent = 'Crear Slider';
        document.getElementById('slider-tag').value   = '';
        document.getElementById('slider-title').value = '';
        document.getElementById('slider-desc').value  = '';
        document.getElementById('slider-show-tag').checked   = true;
        document.getElementById('slider-show-title').checked = true;
        document.getElementById('slider-show-desc').checked  = true;
        document.getElementById('slider-show-cta').checked   = true;
        document.getElementById('slider-img').value   = '';
        document.getElementById('slider-img').required = true;
        document.getElementById('slider-img-preview-wrap').style.display = 'none';
        document.getElementById('slider-img-hint').style.display = 'none';
        AdminUI.openModal('slider-modal');
    },

    // Abrir modal para EDITAR slider existente
    openSliderEditModal(index) {
        const s = this.data.sliders[index];
        if (!s) return;
        document.getElementById('slider-edit-index').value  = index;
        document.getElementById('slider-modal-title').innerHTML = '<i class="ph ph-pencil-simple"></i> Editar Slider';
        document.getElementById('slider-submit-label').textContent = 'Guardar Cambios';
        document.getElementById('slider-tag').value   = s.tag   || '';
        document.getElementById('slider-title').value = s.title || '';
        document.getElementById('slider-desc').value  = s.desc  || '';
        document.getElementById('slider-show-tag').checked   = s.showTag   !== false;
        document.getElementById('slider-show-title').checked = s.showTitle !== false;
        document.getElementById('slider-show-desc').checked  = s.showDesc  !== false;
        document.getElementById('slider-show-cta').checked   = s.showCta   !== false;
        document.getElementById('slider-img').value   = '';
        document.getElementById('slider-img').required = false;
        const previewWrap = document.getElementById('slider-img-preview-wrap');
        const previewImg  = document.getElementById('slider-img-preview');
        const hint        = document.getElementById('slider-img-hint');
        if (s.img) {
            previewImg.src = s.img;
            previewWrap.style.display = 'block';
            hint.style.display = 'block';
        } else {
            previewWrap.style.display = 'none';
            hint.style.display = 'none';
        }
        AdminUI.openModal('slider-modal');
    },

    openSliderStyleModal(idx) {
        const s  = this.data.sliders[idx];
        const st = s?.style || {};
        document.getElementById('slider-style-index').value    = idx;
        document.getElementById('ss-title-font').value         = st.titleFont  || '';
        document.getElementById('ss-tag-font').value           = st.tagFont    || '';
        document.getElementById('ss-desc-font').value          = st.descFont   || '';
        document.getElementById('ss-title-color').value        = st.titleColor || '#ffffff';
        document.getElementById('ss-tag-color').value          = st.tagColor   || '#FF0000';
        document.getElementById('ss-desc-color').value         = st.descColor  || '#DDDDDD';
        document.getElementById('ss-title-size').value         = st.titleSize  || '';
        document.getElementById('ss-tag-size').value           = st.tagSize    || '';
        document.getElementById('ss-desc-size').value          = st.descSize   || '';
        document.getElementById('ss-align').value              = st.align      || 'center';
        document.getElementById('ss-shadow').checked           = st.textShadow && st.textShadow !== 'none';
        document.getElementById('ss-line-height').value        = st.lineHeight || '';
        document.getElementById('slider-style-name').innerText = s?.title || 'Slider';
        this.updateSliderPreview(s);
        AdminUI.openModal('slider-style-modal');
    },

    updateSliderPreview(slider) {
        const idx = parseInt(document.getElementById('slider-style-index').value);
        const s   = slider || this.data.sliders[idx];
        if (!s) return;
        const titleFont  = document.getElementById('ss-title-font').value  || 'Outfit, sans-serif';
        const tagFont    = document.getElementById('ss-tag-font').value    || 'Inter, sans-serif';
        const descFont   = document.getElementById('ss-desc-font').value   || 'Inter, sans-serif';
        const titleColor = document.getElementById('ss-title-color').value || '#ffffff';
        const tagColor   = document.getElementById('ss-tag-color').value   || '#FF0000';
        const descColor  = document.getElementById('ss-desc-color').value  || '#DDDDDD';
        const titleSize  = document.getElementById('ss-title-size').value  || '2.5rem';
        const tagSize    = document.getElementById('ss-tag-size').value    || '0.9rem';
        const descSize   = document.getElementById('ss-desc-size').value   || '1rem';
        const align      = document.getElementById('ss-align').value       || 'center';
        const shadow     = document.getElementById('ss-shadow').checked    ? '2px 2px 8px rgba(0,0,0,0.9)' : 'none';
        const lineH      = document.getElementById('ss-line-height').value || '1.4';
        const prev       = document.getElementById('slider-preview-box');
        if (!prev) return;
        prev.style.backgroundImage = `url('${s.img}')`;
        prev.innerHTML = `
            <div style="position:absolute;inset:0;background:rgba(0,0,0,0.5);"></div>
            <div style="position:relative;z-index:2;text-align:${align};padding:1.5rem;line-height:${lineH};width:100%;">
                ${(s.showTag !== false && s.tag) ? `<div style="font-family:${tagFont};color:${tagColor};font-size:${tagSize};font-weight:900;letter-spacing:3px;text-transform:uppercase;text-shadow:${shadow};margin-bottom:0.5rem;">${s.tag}</div>` : ''}
                ${(s.showTitle !== false && s.title) ? `<div style="font-family:${titleFont};color:${titleColor};font-size:${titleSize};font-weight:900;text-shadow:${shadow};margin-bottom:0.4rem;text-transform:uppercase;">${s.title}</div>` : ''}
                ${(s.showDesc !== false && s.desc) ? `<div style="font-family:${descFont};color:${descColor};font-size:${descSize};text-shadow:${shadow};">${s.desc}</div>` : ''}
                ${s.showCta !== false ? `<div style="margin-top:0.8rem;display:inline-block;padding:0.5rem 1rem;background:var(--accent);color:#fff;font-size:0.7rem;font-weight:900;text-transform:uppercase;">Ver drops</div>` : ''}
            </div>`;
    },

    // ── BIND EVENTS ───────────────────────────────────────────────
    // ══════════════════════════════════════════════════════════════
    //  ANALYTICS
    // ══════════════════════════════════════════════════════════════
    async loadAnalytics() {
        try {
            const res  = await fetch('api/analytics.php?action=stats', { credentials: 'include' });
            const json = await res.json();
            if (!json.success) return;
            const an = json.analytics || {};
            this._renderAnalytics(an);
            this.loadPerfStats();
        } catch (e) {
            AdminUI.showToast('Error cargando analytics.', 'error');
        }
    },

    _renderAnalytics(an) {
        const views  = an.views  || {};
        const clicks = an.clicks || {};
        const daily  = an.daily  || {};

        // Totales
        const totalViews  = Object.values(views).reduce((a,b) => a+b, 0);
        const totalClicks = Object.values(clicks).reduce((a,b) => a+b, 0);
        const conversion  = totalViews > 0 ? ((totalClicks / totalViews) * 100).toFixed(1) + '%' : '—';

        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('ak-total-views',  totalViews.toLocaleString());
        set('ak-total-clicks', totalClicks.toLocaleString());
        set('ak-conversion',   conversion);

        // Top drops
        const topDrops = document.getElementById('analytics-top-drops');
        if (topDrops) {
            const sorted = Object.entries(views).sort((a,b) => b[1]-a[1]).slice(0,8);
            if (!sorted.length) {
                topDrops.innerHTML = '<p class="form-hint" style="text-align:center;padding:1.5rem 0;"><i class="ph ph-chart-bar"></i> Sin vistas registradas aún.</p>';
            } else {
                const maxV = sorted[0][1] || 1;
                topDrops.innerHTML = sorted.map(([pid, count]) => {
                    const product = (this.data.products || []).find(p => String(p.id) === String(pid));
                    const name    = product?.name || `Producto #${pid}`;
                    const pct     = Math.round((count / maxV) * 100);
                    const clks    = clicks[pid] || 0;
                    const conv    = count > 0 ? ((clks/count)*100).toFixed(1) + '%' : '0%';
                    return `<div style="display:flex;align-items:center;gap:0.8rem;margin-bottom:0.7rem;">
                        <div style="width:130px;font-size:0.8rem;color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex-shrink:0;">${name}</div>
                        <div style="flex:1;background:var(--border-2);border-radius:4px;height:8px;overflow:hidden;">
                            <div style="width:${pct}%;height:100%;background:var(--accent);border-radius:4px;transition:width 0.5s;"></div>
                        </div>
                        <div style="font-size:0.78rem;color:var(--text);font-weight:700;width:40px;text-align:right;">${count}</div>
                        <div style="font-size:0.72rem;color:var(--text-3);width:50px;text-align:right;">${conv} CTA</div>
                    </div>`;
                }).join('');
            }
        }

        // Daily chart (últimos 7 días)
        const chartEl  = document.getElementById('analytics-daily-chart');
        const labelsEl = document.getElementById('analytics-daily-labels');
        if (chartEl && labelsEl) {
            const days    = [];
            const today   = new Date();
            for (let i = 6; i >= 0; i--) {
                const d   = new Date(today); d.setDate(d.getDate() - i);
                const key = d.toISOString().slice(0, 10);
                const dayViews = Object.values(daily[key]?.views || {}).reduce((a,b) => a+b, 0);
                days.push({ key, label: d.toLocaleDateString('es', {weekday:'short'}), views: dayViews });
            }
            const maxD = Math.max(...days.map(d => d.views), 1);
            chartEl.innerHTML = days.map(d => {
                const h = Math.round((d.views / maxD) * 80);
                return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:0.3rem;">
                    <div style="font-size:0.65rem;color:#555;">${d.views||''}</div>
                    <div style="width:100%;background:var(--accent);border-radius:3px 3px 0 0;height:${Math.max(h,d.views?2:0)}px;transition:height 0.5s;opacity:${d.views?'1':'0.2'};"></div>
                </div>`;
            }).join('');
            labelsEl.innerHTML = days.map(d =>
                `<div class="analytics-day-label">${d.label}</div>`
            ).join('');
        }

        // Tabla detallada
        const tbody = document.getElementById('analytics-table-body');
        if (tbody) {
            const prods = this.data.products || [];
            if (!prods.length) { tbody.innerHTML = `<tr><td colspan="5" class="table-empty-state"><i class="ph ph-chart-bar"></i> Sin productos.</td></tr>`; return; }
            tbody.innerHTML = prods
                .map(p => {
                    const v = views[String(p.id)] || 0;
                    const c = clicks[String(p.id)] || 0;
                    const orders = (this.data.orders || []).filter(o =>
                        String(o.productId) === String(p.id) ||
                        (Array.isArray(o.itemsArray) && o.itemsArray.some(i => String(i.productId) === String(p.id)))
                    ).length;
                    const conv = v > 0 ? ((c/v)*100).toFixed(1)+'%' : '—';
                    return `<tr>
                        <td><strong>${p.name}</strong></td>
                        <td style="text-align:center;font-weight:700;color:var(--text);">${v.toLocaleString()}</td>
                        <td style="text-align:center;color:var(--info);">${c.toLocaleString()}</td>
                        <td style="text-align:center;color:${parseFloat(conv)>5?'var(--success)':'var(--text-2)'};">${conv}</td>
                        <td style="text-align:center;color:var(--success);">${orders}</td>
                    </tr>`;
                })
                .sort((a,b) => {
                    const va = views[String(b)] || 0;
                    const vb = views[String(a)] || 0;
                    return vb - va;
                })
                .join('');
        }
    },

    // ══════════════════════════════════════════════════════════════
    //  PERFORMANCE METRICS
    // ══════════════════════════════════════════════════════════════
    async loadPerfStats() {
        try {
            const res = await fetch('api/analytics.php?action=perfStats', { credentials: 'include' });
            const json = await res.json();
            if (!json.success) return;
            const a = json.averages;
            const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            set('perf-load',   a.avg_load ? a.avg_load + 'ms' : '—');
            set('perf-dom',    a.avg_dom ? a.avg_dom + 'ms' : '—');
            set('perf-paint',  a.avg_paint ? a.avg_paint + 'ms' : '—');
            set('perf-ttfb',   a.avg_ttfb ? a.avg_ttfb + 'ms' : '—');
            set('perf-samples', a.total_samples?.toLocaleString() || '0');
            const container = document.getElementById('perf-recent');
            if (!container) return;
            if (!json.recent?.length) {
                container.innerHTML = '<p style="text-align:center;padding:0.5rem 0;color:var(--text-3);"><i class="ph ph-gauge"></i> Sin datos de rendimiento aún. Los usuarios deben cargar la tienda para generar métricas.</p>';
                return;
            }
            container.innerHTML = '<div style="font-weight:700;margin-bottom:0.4rem;font-size:0.82rem;">Últimas muestras:</div>' +
                json.recent.map(r => {
                    const d = new Date(r.reported_at);
                    return `<div style="display:flex;gap:1rem;padding:0.2rem 0;border-bottom:1px solid var(--border-2);">
                        <span style="width:100px;flex-shrink:0;color:var(--text-3);">${d.toLocaleTimeString('es')}</span>
                        <span style="width:60px;">${r.load_time_ms}ms</span>
                        <span style="color:var(--text-3);font-size:0.75rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${r.page_url}</span>
                    </div>`;
                }).join('');
        } catch (e) {
            console.warn('Error loading perf stats:', e);
        }
    },

    // ══════════════════════════════════════════════════════════════
    //  PUSH NOTIFICATIONS
    // ══════════════════════════════════════════════════════════════
    async loadPushStats() {
        try {
            const [statsRes, analRes] = await Promise.all([
                fetch('api/push.php?action=stats'),
                fetch('api/analytics.php?action=stats'),
            ]);
            const stats = await statsRes.json();
            const anal  = await analRes.json();

            const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

            if (stats.success) {
                set('push-sub-count', stats.totalSubs.toLocaleString());
                set('ak-push-subs',   stats.totalSubs.toLocaleString());

                const totalSent = (stats.sentHistory || []).reduce((a,h) => a + (h.sent||0), 0);
                set('push-total-sent', totalSent.toLocaleString());

                // Estado del sistema con alert-box
                const statusEl = document.getElementById('push-system-status');
                if (statusEl) {
                    if (stats.hasVapidKeys) {
                        statusEl.className = 'alert-box alert-success';
                        statusEl.innerHTML = `<i class="ph ph-check-circle"></i><span><strong>Sistema activo</strong> — Claves VAPID configuradas. ${stats.totalSubs} suscriptor${stats.totalSubs!==1?'es':''} activo${stats.totalSubs!==1?'s':''}.</span>`;
                    } else {
                        statusEl.className = 'alert-box alert-warning';
                        statusEl.innerHTML = `<i class="ph ph-warning"></i><span><strong>Configuración pendiente</strong> — Las claves VAPID se generarán automáticamente al primer uso del sistema.</span>`;
                    }
                }

                // Historial
                const hbody = document.getElementById('push-history-body');
                if (hbody) {
                    if (!stats.sentHistory?.length) {
                        hbody.innerHTML = '<tr><td colspan="5" class="table-empty-state"><i class="ph ph-paper-plane-tilt"></i> Sin envíos registrados.</td></tr>';
                    } else {
                        const history = [...stats.sentHistory].reverse(); // más reciente primero
                        hbody.innerHTML = history.map(h => `<tr>
                            <td style="font-size:0.78rem;color:#555;white-space:nowrap;">${h.date}</td>
                            <td><strong style="color:var(--text)">${h.title}</strong></td>
                            <td class="col-hide-sm" style="color:#666;font-size:0.8rem;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${h.body||'—'}</td>
                            <td><span class="status-badge active">${h.sent||0}</span></td>
                            <td>${(h.failed||0)>0 ? `<span class="status-badge soldout">${h.failed}</span>` : '<span class="form-hint">—</span>'}</td>
                        </tr>`).join('');
                    }
                }
            }

            // Populate drop selector
            const dropSel = document.getElementById('push-drop-select');
            if (dropSel) {
                const existing = dropSel.innerHTML.split('\n')[0];
                dropSel.innerHTML = '<option value="">Sin drop específico</option>' +
                    (this.data.products || [])
                        .filter(p => p.status === 'Activo')
                        .map(p => `<option value="${p.id}">${p.name} ($${parseFloat(p.price).toFixed(2)})</option>`)
                        .join('');
            }
        } catch (e) {
            AdminUI.showToast('Error cargando stats de push.', 'error');
        }
    },

    // ══════════════════════════════════════════════════════════════
    //  ACCESS LOG
    // ══════════════════════════════════════════════════════════════
    async loadAccessLog() {
        try {
            const [statsRes, listRes] = await Promise.all([
                fetch('api/auth.php?action=access_log_stats'),
                fetch('api/auth.php?action=access_log_list&limit=100'),
            ]);
            const stats = await statsRes.json();
            const list  = await listRes.json();

            const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

            if (stats.success) {
                set('ak-access-total', stats.totalAccesses.toLocaleString());
                if (stats.lastAccess) {
                    const d = new Date(stats.lastAccess.logged_at);
                    set('ak-access-last', `${stats.lastAccess.username} — ${d.toLocaleString('es')}`);
                } else {
                    set('ak-access-last', '—');
                }
            }

            const tbody = document.getElementById('access-log-table-body');
            if (!tbody) return;
            if (!list.success || !list.rows.length) {
                tbody.innerHTML = `<tr><td colspan="4" class="table-empty-state"><i class="ph ph-shield-check" aria-hidden="true"></i> Sin accesos registrados.</td></tr>`;
                return;
            }
            tbody.innerHTML = list.rows.map(r => {
                const d = new Date(r.logged_at);
                const ua = r.user_agent || '';
                const uaShort = ua.length > 60 ? ua.slice(0, 60) + '…' : ua;
                return `<tr>
                    <td style="white-space:nowrap;">${d.toLocaleString('es')}</td>
                    <td><strong>${r.username}</strong></td>
                    <td style="font-family:monospace;font-size:0.82rem;">${r.ip}</td>
                    <td style="font-size:0.78rem;color:var(--text-2);max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${ua.replace(/"/g,'&quot;')}">${uaShort}</td>
                </tr>`;
            }).join('');
        } catch (e) {
            AdminUI.showToast('Error cargando historial de accesos.', 'error');
        }
    },

    onPushDropSelect(productId) {
        const urlInput = document.getElementById('push-url');
        if (!urlInput) return;
        urlInput.value = productId ? `/drop.php?id=${productId}` : '/index.html';
    },

    applyPushPreset(type) {
        const presets = {
            newdrop:   { title: 'ðŸ”¥ ¡Nuevo Drop disponible!', body: 'Acaba de llegar un nuevo drop al catálogo. ¡Entra antes que se agote!' },
            discount:  { title: 'ðŸ·️ Descuento Especial', body: 'Tenemos un código de descuento exclusivo para ti. ¡Úsalo antes de que expire!' },
            lastunits: { title: 'âš ️ ¡Últimas Unidades!', body: 'Quedan muy pocas unidades de este drop. ¡Apúrate antes de que se acabe!' },
            restock:   { title: '✅ ¡Volvió al stock!', body: 'El drop que te gustó está disponible nuevamente. ¡No te lo pierdas esta vez!' },
        };
        const p = presets[type];
        if (!p) return;
        const titleEl = document.getElementById('push-title');
        const bodyEl  = document.getElementById('push-body');
        if (titleEl) titleEl.value = p.title;
        if (bodyEl)  bodyEl.value  = p.body;
    },

    previewPushNotification() {
        const title = document.getElementById('push-title')?.value || 'FakeStyle';
        const body  = document.getElementById('push-body')?.value  || '';
        if (!('Notification' in window)) {
            AdminUI.showAlert('No soportado', 'Tu navegador no soporta notificaciones.', 'warning');
            return;
        }
        if (Notification.permission === 'granted') {
            new Notification(title, { body, icon: '/uploads/og_default.jpg', tag: 'preview' });
        } else {
            Notification.requestPermission().then(perm => {
                if (perm === 'granted') new Notification(title, { body, icon: '/uploads/og_default.jpg', tag: 'preview' });
                else AdminUI.showAlert('Permiso denegado', 'Habilita las notificaciones en tu navegador para ver la vista previa.', 'warning');
            });
        }
    },

    async sendPushNotification() {
        const title = document.getElementById('push-title')?.value?.trim();
        const body  = document.getElementById('push-body')?.value?.trim();
        const url   = document.getElementById('push-url')?.value?.trim() || '/';
        if (!title || !body) { AdminUI.showAlert('Campos requeridos', 'Completa el título y mensaje.', 'warning'); return; }

        const btn = document.getElementById('push-send-btn');
        if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ph ph-spinner"></i> Enviando...'; }

        try {
            const res  = await fetch('api/push.php?action=notify', {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': AdminController._csrfToken || '' },
                body: JSON.stringify({ title, body, url }),
            });
            const json = await res.json();
            if (json.success) {
                AdminUI.showToast(`✔ Enviado a ${json.sent} suscriptores.${json.failed?' '+json.failed+' fallidos.':''}`, 'success');
                this.loadPushStats();
            } else {
                AdminUI.showAlert('Error', json.message || 'No se pudo enviar.', 'error');
            }
        } catch (e) {
            AdminUI.showAlert('Error', 'Fallo de conexión al servidor.', 'error');
        } finally {
            if (btn) { btn.disabled = false; btn.innerHTML = '<i class="ph ph-paper-plane-tilt"></i> Enviar a Todos'; }
        }
    },

    bindEvents() {
        // Drop form
        document.getElementById('drop-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const submitBtn = e.target.querySelector('button[type="submit"]');
            AdminUI.setLoading(submitBtn, true, 'Guardando...');
            const idStr  = document.getElementById('drop-id').value;
            const file   = document.getElementById('drop-img').files[0];
            let imgUrl   = 'https://placehold.co/500x600/111/333?text=FakeStyle';
            if (idStr) imgUrl = this.data.products.find(x => x.id == idStr)?.img || imgUrl;
            if (file)  imgUrl = await this.uploadImagePHP(file);
            const existingProduct = idStr ? this.data.products.find(x => x.id == idStr) : null;
            const getV = id => (document.getElementById(id)?.value || '').trim();
            const resetBtn = () => AdminUI.setLoading(submitBtn, false);
            const dropData = {
                id:          idStr ? parseInt(idStr) : Date.now(),
                name:        getV('drop-name'),
                category:    getV('drop-category'),
                price:       parseFloat(getV('drop-price')),
                stock:       parseInt(getV('drop-stock')),
                isLimited:   document.getElementById('drop-is-limited').checked,
                startDate:   getV('drop-start'),
                endDate:     getV('drop-end'),
                status:      getV('drop-status'),
                description: getV('drop-desc'),
                createdAt:   idStr ? (existingProduct?.createdAt || Date.now()) : Date.now(),
                img:         imgUrl,
                // Sizes & colors from working arrays (fully editable)
                sizes:       [...this._editSizes],
                colors:      [...this._editColors],
                // Specs técnicas
                material:    getV('spec-material'),
                gramaje:     getV('spec-gramaje'),
                acabado:     getV('spec-acabado'),
                origen:      getV('spec-origen'),
                cuidado:     getV('spec-cuidado'),
                specNotas:   getV('spec-notas'),
            };
            // Validate required fields
            if (!dropData.name) { resetBtn(); AdminUI.showAlert('Campo requerido', 'El nombre del drop es obligatorio.', 'warning'); return; }
            if (isNaN(dropData.price) || dropData.price <= 0) { resetBtn(); AdminUI.showAlert('Precio inválido', 'Ingresa un precio válido mayor que 0.', 'warning'); return; }
            if (isNaN(dropData.stock) || dropData.stock < 0) { resetBtn(); AdminUI.showAlert('Stock inválido', 'Ingresa un stock válido (0 o más).', 'warning'); return; }
            if (idStr) {
                const idx = this.data.products.findIndex(x => x.id == dropData.id);
                if (idx !== -1) this.data.products[idx] = dropData;
                else this.data.products.push(dropData);
            } else {
                this.data.products.push(dropData);
            }
            const ok = await this.saveData(false, submitBtn);
            if (ok) {
                this.renderAll();
                AdminUI.closeModal('drop-modal');
                AdminUI.showToast(idStr ? 'Drop actualizado.' : 'Drop creado.', 'success');
            }
        });

        // Category form
        document.getElementById('category-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const submitBtn = e.target.querySelector('button[type="submit"]');
            AdminUI.setLoading(submitBtn, true, 'Guardando...');
            const oldName = document.getElementById('category-old-name').value;
            const newName = document.getElementById('category-name').value.trim();
            const status  = document.getElementById('category-status').value;
            if (!newName) { AdminUI.setLoading(submitBtn, false); return; }
            if (oldName) {
                const cat = this.data.categories.find(c => c.name === oldName);
                if (cat) { cat.name = newName; cat.status = status; }
                this.data.products.forEach(p => { if (p.category === oldName) p.category = newName; });
            } else {
                // Evitar duplicados
                if (this.data.categories.find(c => c.name === newName)) {
                    AdminUI.showAlert('Duplicado', `La categoría "${newName}" ya existe.`, 'warning');
                    AdminUI.setLoading(submitBtn, false); return;
                }
                this.data.categories.push({ name: newName, status });
            }
            const ok = await this.saveData(false, submitBtn);
            if (ok) {
                this.renderAll();
                AdminUI.closeModal('category-modal');
                AdminUI.showToast(oldName ? 'Categoría actualizada.' : 'Categoría creada.', 'success');
            }
        });

        // Discount form
        document.getElementById('discount-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const submitBtn = e.target.querySelector('button[type="submit"]');
            AdminUI.setLoading(submitBtn, true, 'Guardando...');
            const idxStr   = document.getElementById('discount-id').value;
            const code     = document.getElementById('discount-code').value.trim().toUpperCase();
            const pct      = parseInt(document.getElementById('discount-pct').value);
            const expires  = document.getElementById('discount-expires').value || null;
            const maxUses  = parseInt(document.getElementById('discount-max-uses').value) || 0;
            const campaign = document.getElementById('discount-campaign').value.trim();
            const active   = document.getElementById('discount-active').checked;

            if (idxStr !== '') {
                const idx = parseInt(idxStr);
                this.data.discountCodes[idx] = Object.assign(this.data.discountCodes[idx], { code, percentage: pct, expiresAt: expires, maxUses, campaign, active });
            } else {
                if (this.data.discountCodes.find(c => c.code === code)) {
                    AdminUI.showAlert('Duplicado', `El código "${code}" ya existe.`, 'warning');
                    AdminUI.setLoading(submitBtn, false); return;
                }
                this.data.discountCodes.push({ code, percentage: pct, expiresAt: expires, maxUses, usedCount: 0, campaign, active });
            }
            const ok = await this.saveData(false, submitBtn);
            if (ok) {
                this.renderAll();
                AdminUI.closeModal('discount-modal');
                AdminUI.showToast(idxStr ? `Código "${code}" actualizado.` : `Código "${code}" creado.`, 'success');
            }
        });

        // Slider form — maneja tanto CREAR como EDITAR
        document.getElementById('slider-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const submitBtn = e.target.querySelector('button[type="submit"]');
            AdminUI.setLoading(submitBtn, true, 'Guardando...');
            const idxStr = document.getElementById('slider-edit-index').value;
            const isEdit = idxStr !== '';
            const idx    = isEdit ? parseInt(idxStr) : -1;
            const file   = document.getElementById('slider-img').files[0];

            // Si es edición y no se subió nueva imagen, conservar la actual
            const existingImg = isEdit ? (this.data.sliders[idx]?.img || '') : '';
            const imgUrl = file ? await this.uploadImagePHP(file) : existingImg;

            if (!imgUrl && !isEdit) {
                AdminUI.setLoading(submitBtn, false);
                AdminUI.showAlert('Imagen requerida', 'Selecciona una imagen de fondo para el slider.', 'warning');
                return;
            }

            const sliderData = {
                tag:   document.getElementById('slider-tag').value.trim(),
                title: document.getElementById('slider-title').value.trim(),
                desc:  document.getElementById('slider-desc').value.trim(),
                showTag:   document.getElementById('slider-show-tag').checked,
                showTitle: document.getElementById('slider-show-title').checked,
                showDesc:  document.getElementById('slider-show-desc').checked,
                showCta:   document.getElementById('slider-show-cta').checked,
                img:   imgUrl,
                style: isEdit ? (this.data.sliders[idx]?.style || {}) : {},
            };

            if (isEdit) {
                this.data.sliders[idx] = sliderData;
            } else {
                this.data.sliders.push(sliderData);
            }
            const ok = await this.saveData(false, submitBtn);
            if (ok) {
                this.renderAll();
                AdminUI.closeModal('slider-modal');
                AdminUI.showToast(isEdit ? 'Slider actualizado correctamente.' : 'Slider creado. Usa "Estilo" para personalizarlo.', 'success');
            }
        });

        // Slider style form
        document.getElementById('slider-style-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const submitBtn = e.target.querySelector('button[type="submit"]');
            const idx = parseInt(document.getElementById('slider-style-index').value);
            if (isNaN(idx) || !this.data.sliders[idx]) return;
            this.data.sliders[idx].style = {
                titleFont:  document.getElementById('ss-title-font').value,
                tagFont:    document.getElementById('ss-tag-font').value,
                descFont:   document.getElementById('ss-desc-font').value,
                titleColor: document.getElementById('ss-title-color').value,
                tagColor:   document.getElementById('ss-tag-color').value,
                descColor:  document.getElementById('ss-desc-color').value,
                titleSize:  document.getElementById('ss-title-size').value,
                tagSize:    document.getElementById('ss-tag-size').value,
                descSize:   document.getElementById('ss-desc-size').value,
                align:      document.getElementById('ss-align').value,
                textShadow: document.getElementById('ss-shadow').checked ? '2px 2px 8px rgba(0,0,0,0.9)' : 'none',
                lineHeight: document.getElementById('ss-line-height').value
            };
            const ok = await this.saveData(false, submitBtn);
            if (ok) {
                this.renderAll();
                AdminUI.closeModal('slider-style-modal');
                AdminUI.showToast('Estilo de slider guardado.', 'success');
            }
        });

        // Preview en tiempo real
        ['ss-title-font','ss-tag-font','ss-desc-font','ss-title-color','ss-tag-color','ss-desc-color',
         'ss-title-size','ss-tag-size','ss-desc-size','ss-align','ss-shadow','ss-line-height'].forEach(id => {
            const el = document.getElementById(id);
            if (el) { el.addEventListener('input', () => this.updateSliderPreview()); el.addEventListener('change', () => this.updateSliderPreview()); }
        });

        // Config form
        document.getElementById('config-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const submitBtn = e.target.querySelector('button[type="submit"]');
            this.data.system.whatsappNumber  = document.getElementById('config-wa-num').value;
            this.data.system.whatsappMessage = document.getElementById('config-wa-msg').value;
            this.data.system.shippingMessage = document.getElementById('config-shipping-msg').value.trim()
                || 'Los envíos con pago contra entrega dependen de la ubicación y se realizan en un plazo máximo de 4 a 5 días.';
            this.saveData(false, submitBtn);
        });

        // Push notifications form
        const pushForm = document.getElementById('push-form');
        if (pushForm) {
            pushForm.addEventListener('submit', e => {
                e.preventDefault();
                AdminController.sendPushNotification();
            });
        }

        // Social form
        document.getElementById('social-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const submitBtn = e.target.querySelector('button[type="submit"]');
            if (!this.data.system.socials) this.data.system.socials = {};
            this.data.system.socials.facebook  = document.getElementById('social-fb').value;
            this.data.system.socials.instagram = document.getElementById('social-ig').value;
            this.data.system.socials.tiktok    = document.getElementById('social-tk').value;
            this.saveData(false, submitBtn);
        });

        // Cerrar modales con Escape
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                ['drop-modal','category-modal','discount-modal','slider-modal','slider-style-modal','sys-alert-modal','order-detail-modal','drop-product-detail-modal']
                    .forEach(id => AdminUI.closeModal(id));
            }
        });

        // Cerrar modales al hacer click en overlay
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', e => {
                if (e.target === modal && modal.id !== 'sys-alert-modal') AdminUI.closeModal(modal.id);
            });
        });
    }
};

window.AdminUI         = AdminUI;
window.AdminController = AdminController;
document.addEventListener('DOMContentLoaded', () => { AdminUI.init(); AdminController.init(); });
