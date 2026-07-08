// ═══════════════════════════════════════════════════════════════
// FakeStyle | api/estado_pedido.ts
// Reescritura 1:1 de estado_pedido.php (página pública de
// seguimiento de pedido). vercel.json reescribe
// /estado_pedido.php → /api/estado_pedido.
// ═══════════════════════════════════════════════════════════════
import type { IncomingMessage, ServerResponse } from 'http';
import fs from 'fs';
import path from 'path';
import { getDB } from '../lib/db';
import { getSystemConfig } from '../lib/system';
import { readSession } from '../lib/session';
import { esc, money, safeJson, jsonForScript } from '../lib/render';

const CSS_STATIC = fs.readFileSync(path.join(__dirname, '../templates/estado_pedido.css'), 'utf8');

// ── Ofuscación (idéntica a la del PHP original) ──────────────────
function ofuscarNombre(name?: string | null): string {
  if (!name) return '—';
  const parts = name.trim().split(' ');
  return parts
    .map((p) => {
      const len = [...p].length;
      if (len <= 2) return p.slice(0, 1) + '*'.repeat(Math.max(0, len - 1));
      return p.slice(0, 1) + '*'.repeat(len - 2) + p.slice(-1);
    })
    .join(' ');
}
function ofuscarTelefono(phone?: string | null): string {
  if (!phone) return '—';
  const clean = phone.replace(/[^0-9+]/g, '');
  const len = clean.length;
  if (len <= 4) return '*'.repeat(len);
  return '*'.repeat(len - 4) + clean.slice(-4);
}
function ofuscarDireccion(address?: string | null): string {
  if (!address) return '—';
  const words = address.trim().split(' ');
  if (words.length <= 3) return address.slice(0, Math.min(12, address.length)) + '... ***';
  return words.slice(0, 2).join(' ') + ' *** ***';
}

const STATUS_CONFIG: Record<string, { step: number; icon: string; color: string; bg: string; desc: string }> = {
  Pendiente: { step: 1, icon: '⏳', color: '#FFCC00', bg: 'rgba(255,204,0,0.12)', desc: 'Tu pedido fue recibido y está en espera de ser procesado.' },
  Preparando: { step: 2, icon: '📦', color: '#FF8C00', bg: 'rgba(255,140,0,0.12)', desc: 'Estamos preparando tu pedido con mucho cuidado.' },
  Enviado: { step: 3, icon: '🚚', color: '#00AAFF', bg: 'rgba(0,170,255,0.12)', desc: 'Tu pedido está en camino. ¡Pronto llegará a tus manos!' },
  Entregado: { step: 4, icon: '✅', color: '#00CC66', bg: 'rgba(0,204,102,0.12)', desc: '¡Tu pedido fue entregado exitosamente! Gracias por tu compra.' },
  Cancelado: { step: 0, icon: '❌', color: '#FF3333', bg: 'rgba(255,51,51,0.12)', desc: 'Este pedido fue cancelado. Contáctanos si tienes dudas.' },
};
const STEPS = ['Pendiente', 'Preparando', 'Enviado', 'Entregado'];

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '', `http://${req.headers.host}`);
  const orderId = parseInt(url.searchParams.get('id') ?? '0', 10) || 0;

  const db = getDB();
  const session = await readSession(req);
  const isAdmin = session.role === 'propietario';
  const isMyOrder = (session.my_orders ?? []).includes(orderId);
  const isAuthorized = isAdmin || isMyOrder;

  let order: any = null;
  let product: any = null;
  let products: any[] = [];
  let system: Record<string, any> = {};

  try {
    system = await getSystemConfig(db);

    if (orderId > 0) {
      const { rows } = await db.query('SELECT * FROM fs_orders WHERE id = $1 LIMIT 1', [orderId]);
      const row = rows[0];
      if (row) {
        order = {
          id: Number(row.id),
          customer: isAuthorized ? row.customer : ofuscarNombre(row.customer),
          phone: isAuthorized ? row.phone : ofuscarTelefono(row.phone),
          address: isAuthorized ? row.address : ofuscarDireccion(row.address),
          notes: isAuthorized ? row.notes : row.notes ? '***' : '',
          productId: row.product_id ? Number(row.product_id) : null,
          items: row.items,
          itemsArray: safeJson(row.items_array, null),
          size: row.size,
          color: row.color,
          quantity: Number(row.quantity),
          date: row.order_date,
          status: row.status,
          total: Number(row.total),
          shippingCost: Number(row.shipping_cost ?? 0),
          shippingZone: row.shipping_zone,
          discountCode: row.discount_code,
          discountPct: Number(row.discount_pct ?? 0),
          discountSaved: Number(row.discount_saved ?? 0),
        };
      }

      if (order?.productId) {
        const pRes = await db.query('SELECT * FROM fs_products WHERE id = $1 LIMIT 1', [order.productId]);
        const pRow = pRes.rows[0];
        if (pRow) {
          product = { ...pRow, sizes: safeJson(pRow.sizes, []), colors: safeJson(pRow.colors, []), specNotas: pRow.spec_notas };
        }
      }

      if (order?.itemsArray && order.itemsArray.length) {
        const pids = [...new Set(order.itemsArray.map((i: any) => Number(i.productId ?? 0)).filter((n: number) => n > 0))];
        if (pids.length) {
          const { rows: pRows } = await db.query(`SELECT * FROM fs_products WHERE id = ANY($1::bigint[])`, [pids]);
          products = pRows.map((pr: any) => ({ ...pr, specNotas: pr.spec_notas }));
        }
      } else if (product) {
        products = [product];
      }
    }
  } catch (e) {
    console.error('estado_pedido.ts DB error:', e);
  }

  const current = order ? order.status ?? 'Pendiente' : '';
  const cfg = STATUS_CONFIG[current] ?? STATUS_CONFIG.Pendiente;
  const logoUrl = system.activeLogo ?? '';
  const theme = system.theme ?? {};
  const accentColor = theme.accentColor ?? '#FF0000';
  const bgColor = theme.bgColor ?? '#000000';
  const surfaceColor = theme.surfaceColor ?? '#0d0d0d';
  const borderColor = theme.borderColor ?? '#1e1e1e';
  const textColor = theme.textColor ?? '#ffffff';
  const trackerBg = theme.trackerBg ?? '#060606';
  const trackerAccent = theme.trackerAccent ?? accentColor;
  let shippingMsg = (system.shippingMessage ?? '').trim();
  if (!shippingMsg) shippingMsg = 'Los envíos con pago contra entrega dependen de la ubicación y se realizan en un plazo máximo de 4 a 5 días.';

  let html = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>FakeStyle | Estado de Pedido ${orderId ? '#' + orderId : ''}</title>
    ${order ? `<meta http-equiv="refresh" content="30">` : ''}
    <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Outfit:wght@400;700;900&family=DM+Sans:wght@300;400;600&display=swap" rel="stylesheet">
    <script src="https://unpkg.com/@phosphor-icons/web@2.1.1"></scr` + `ipt>
    <style>
        :root {
            --bg:      ${esc(bgColor)};
            --surface: ${esc(surfaceColor)};
            --border:  ${esc(borderColor)};
            --accent:  ${esc(accentColor)};
            --text:    ${esc(textColor)};
            --muted:   #666;
            --tracker-bg:     ${esc(trackerBg)};
            --tracker-accent: ${esc(trackerAccent)};
            --font-h:  'Bebas Neue', 'Outfit', sans-serif;
            --font-b:  'DM Sans', 'Inter', sans-serif;
        }
${CSS_STATIC}
    </style>
</head>
<body>

<nav class="navbar">
    ${logoUrl
      ? `<a href="index.html" class="nav-logo"><img src="${esc(logoUrl)}" alt="FakeStyle"></a>`
      : `<a href="index.html" class="nav-logo">Fake<span>Style</span>.</a>`}
    <a href="index.html" class="nav-back"><i class="ph ph-arrow-left"></i> Volver al catálogo</a>
</nav>
`;

  if (!orderId || !order) {
    html += `
<div class="not-found">
    <div class="nf-icon"><i class="ph ph-magnifying-glass"></i></div>
    <h2>${!orderId ? 'Sin número de pedido' : 'Pedido no encontrado'}</h2>
    <p>${!orderId ? 'No se proporcionó un número de pedido en la URL.' : `No encontramos ningún pedido con el número #${orderId}.`}</p>
    <a href="index.html" class="btn-primary" style="max-width:250px;margin:0 auto;">
        <i class="ph ph-arrow-left"></i> Ir al catálogo
    </a>
</div>
<footer class="page-footer">
    <p>© ${new Date().getFullYear()} FakeStyle — Streetwear &amp; Oversize culture. &nbsp;·&nbsp; <a href="index.html">Volver al catálogo</a></p>
</footer>
</body>
</html>`;
    send(res, html);
    return;
  }

  const isCancelled = current === 'Cancelado';
  const currentStep = cfg.step;

  html += `
<div class="hero">
    <p class="hero-label">Seguimiento de pedido</p>
    <h1 class="order-number">#${orderId}</h1>
    <div class="status-badge-hero" style="color:${cfg.color};background:${cfg.bg};border-color:${cfg.color};">
        <span class="icon">${cfg.icon}</span>
        <span>${esc(current)}</span>
    </div>
    <p class="status-desc">${cfg.desc}</p>
    <p style="color:#333;font-size:0.75rem;margin-top:1rem;display:flex;align-items:center;justify-content:center;gap:0.4rem;">
        <span style="width:7px;height:7px;border-radius:50%;background:#00CC66;display:inline-block;animation:livepulse 1.4s ease-in-out infinite;"></span>
        Actualizado: ${new Date().toLocaleString('es-SV')}
        &nbsp;·&nbsp; Se actualiza automáticamente cada 30 segundos
    </p>
    <style>@keyframes livepulse{0%,100%{opacity:1}50%{opacity:.3}}</style>
</div>
`;

  if (!isCancelled) {
    html += `<div class="progress-wrap"><div class="progress-steps">`;
    STEPS.forEach((step, idx) => {
      const stepNum = idx + 1;
      const stepCfg = STATUS_CONFIG[step];
      const isDone = currentStep > stepNum;
      const isCurr = current === step;
      const dotClass = isDone ? 'done' : isCurr ? 'current' : 'pending';
      html += `
        <div class="step-item">
            <div class="step-dot ${dotClass}" ${isCurr ? `style="--step-color:${stepCfg.color};--step-bg:${stepCfg.bg};--step-glow:${stepCfg.bg}"` : ''}>
                ${isDone ? `<i class="ph-fill ph-check" style="color:#00CC66;font-size:1.1rem;"></i>` : `<span style="font-size:1rem;">${stepCfg.icon}</span>`}
            </div>
            <span class="step-label ${dotClass}">${step}</span>
            ${idx < STEPS.length - 1 ? `<div class="step-connector${isDone ? ' done' : ''}"></div>` : ''}
        </div>`;
    });
    html += `</div></div>`;
  }

  // ── Tarjeta de producto(s) ─────────────────────────────────────
  const multiItem = order.itemsArray && order.itemsArray.length > 1;
  let productCardBody = '';
  if (multiItem) {
    productCardBody = `<div style="display:flex;flex-direction:column;gap:0.6rem;">`;
    for (const item of order.itemsArray) {
      const ip = products.find((pr) => String(pr.id) === String(item.productId ?? ''));
      productCardBody += `
            <div style="display:flex;align-items:center;gap:0.8rem;padding:0.6rem 0;border-bottom:1px solid #1a1a1a;">
                ${ip?.img ? `<img src="${esc(ip.img)}" style="width:52px;height:52px;object-fit:cover;border-radius:6px;border:1px solid #2a2a2a;flex-shrink:0;" onerror="this.src='https://placehold.co/52x52/111/333?text=FS'">` : ''}
                <div style="flex:1;">
                    <div style="font-weight:700;color:#fff;font-size:0.9rem;">${esc(item.name ?? '')}</div>
                    <div style="color:#888;font-size:0.82rem;">
                        Talla: <strong style="color:#ccc;">${esc(item.size ?? '—')}</strong> &nbsp;·&nbsp;
                        Color: <strong style="color:#ccc;">${esc(item.color ?? '—')}</strong> &nbsp;·&nbsp;
                        x${Number(item.qty ?? 1)}
                    </div>
                </div>
                <div style="font-weight:700;color:#fff;font-size:0.9rem;">$${money(Number(item.unitPrice ?? 0) * Number(item.qty ?? 1))}</div>
            </div>`;
    }
    productCardBody += `</div>`;
  } else if (product) {
    productCardBody = `
        <div class="product-mini">
            <img src="${esc(product.img ?? '')}" alt="${esc(product.name ?? '')}" onerror="this.src='https://placehold.co/70x70/111/333?text=FS'">
            <div class="product-mini-info">
                <h4>${esc(order.items ?? product.name)}</h4>
                <p>${esc(order.size ?? '')} · ${esc(order.color ?? '')} · x${Number(order.quantity ?? 1)}</p>
                <p style="color:#fff;font-weight:700;margin-top:0.3rem;">$${money(order.total)}</p>
            </div>
        </div>`;
  }

  const discountHtml = order.discountCode
    ? `<div class="discount-info" style="margin-top:0.8rem;">
            <i class="ph ph-tag"></i>
            Descuento aplicado: <strong>${esc(order.discountCode)} (${order.discountPct}% OFF)</strong>
            &nbsp;·&nbsp; Ahorraste <strong>$${money(order.discountSaved)}</strong>
        </div>`
    : '';

  html += `
<div class="container">
    <div class="detail-card">
        <div class="detail-card-header"><i class="ph ph-t-shirt"></i> Producto${multiItem ? `s del pedido (${order.itemsArray.length})` : ''}</div>
        ${productCardBody}
        ${discountHtml}
    </div>

    <div class="detail-card">
        <div class="detail-card-header"><i class="ph ph-truck"></i> Datos del pedido</div>
        <div class="detail-grid">
            <div class="detail-row"><span class="detail-label">Cliente</span><span class="detail-value">${esc(order.customer ?? '—')}</span></div>
            <div class="detail-row"><span class="detail-label">Teléfono</span><span class="detail-value">${esc(order.phone ?? '—')}</span></div>
            <div class="detail-row"><span class="detail-label">Fecha</span><span class="detail-value">${esc(order.date ?? '—')}</span></div>
            <div class="detail-row"><span class="detail-label">Estado actual</span><span class="detail-value" style="color:${cfg.color};font-weight:700;">${cfg.icon} ${esc(current)}</span></div>
            <div class="detail-row full"><span class="detail-label">Dirección de entrega</span><span class="detail-value">${esc(order.address ?? '—')}</span></div>
            ${order.notes ? `<div class="detail-row full"><span class="detail-label">Observaciones</span><span class="detail-value" style="color:#888;">${esc(order.notes)}</span></div>` : ''}
        </div>
    </div>

    <div class="detail-card">
        <div class="detail-card-header"><i class="ph ph-hand-coins"></i> Pago y envío</div>
        <div class="detail-grid">
            <div class="detail-row"><span class="detail-label">Método de pago</span><span class="detail-value green"><i class="ph-fill ph-hand-coins"></i> Contra entrega</span></div>
            <div class="detail-row"><span class="detail-label">Total a pagar</span><span class="detail-value accent">$${money(order.total)}</span></div>
        </div>
        <div style="display:flex;align-items:flex-start;gap:0.6rem;margin-top:0.8rem;padding:0.65rem 0.9rem;background:rgba(255,140,0,0.07);border:1px solid rgba(255,140,0,0.2);border-radius:8px;font-size:0.82rem;color:#AA7700;line-height:1.5;">
            <i class="ph ph-clock" style="color:#FF8C00;flex-shrink:0;font-size:1rem;margin-top:0.1rem;"></i>
            ${esc(shippingMsg)}
        </div>
    </div>
`;

  // ── Especificaciones técnicas ──────────────────────────────────
  const specsProducts = multiItem
    ? order.itemsArray
        .map((item: any) => products.find((pr) => String(pr.id) === String(item.productId ?? '')))
        .filter(Boolean)
    : product
      ? [product]
      : [];

  const specRowsFor = (sp: any) =>
    ([
      ['Material', sp.material],
      ['Gramaje', sp.gramaje],
      ['Acabado', sp.acabado],
      ['Confección', sp.origen],
      ['Cuidado', sp.cuidado],
    ] as Array<[string, string]>).filter(([, v]) => v);

  const hasAnySpec = specsProducts.some((sp: any) => specRowsFor(sp).length > 0 || sp.specNotas);

  if (hasAnySpec) {
    html += `<div class="detail-card"><div class="detail-card-header"><i class="ph ph-clipboard-text"></i> Especificaciones del producto</div>`;
    for (const sp of specsProducts) {
      const rows = specRowsFor(sp);
      if (!rows.length && !sp.specNotas) continue;
      if (specsProducts.length > 1) {
        html += `<div style="font-size:0.75rem;color:#555;text-transform:uppercase;letter-spacing:0.5px;font-weight:700;padding:0.5rem 0 0.3rem;border-top:1px solid #1a1a1a;margin-top:0.4rem;">${esc(sp.name ?? '')}</div>`;
      }
      html += `<div class="detail-grid">`;
      for (const [lbl, val] of rows) {
        html += `<div class="detail-row"><span class="detail-label">${lbl}</span><span class="detail-value">${esc(val)}</span></div>`;
      }
      if (sp.specNotas) {
        html += `<div class="detail-row full" style="margin-top:0.3rem;"><span class="detail-label">Notas</span><span class="detail-value" style="color:#888;font-style:italic;">${esc(sp.specNotas)}</span></div>`;
      }
      html += `</div>`;
    }
    html += `</div>`;
  }

  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0] ?? 'https';
  const selfUrl = `${proto}://${req.headers.host}${req.url ?? ''}`;

  html += `
    <div class="action-row">
        <a href="estado_pedido.php?id=${orderId}" class="btn-primary"><i class="ph ph-arrows-clockwise"></i> Actualizar estado</a>
        <a href="api/order_pdf.php?id=${orderId}" class="btn-secondary" target="_blank" rel="noopener"><i class="ph ph-file-pdf"></i> Descargar PDF</a>
        <a href="index.html" class="btn-secondary"><i class="ph ph-storefront"></i> Seguir realizando pedidos</a>
    </div>

    <p class="refresh-note">
        <i class="ph ph-info"></i>
        También puedes buscar tu pedido directamente desde la tienda con tu código <strong>#${orderId}</strong>.
    </p>

    <script>
    function downloadOrderHtml() {
        const statusColor = { 'Pendiente':'#FFCC00','Preparando':'#FF8C00','Enviado':'#00AAFF','Entregado':'#00CC66','Cancelado':'#FF3333' };
        const currentStatus = ${jsonForScript(current)};
        const sc = statusColor[currentStatus] || '#888';
        const now = new Date().toLocaleString('es-SV');

        const productRows = ${jsonForScript(buildProductRows(order))};
        const productHtml = productRows.map(r =>
            \`<tr>
                <td style="padding:0.7rem 1rem;border-bottom:1px solid #1a1a1a;color:#ccc;">\${r.name}</td>
                <td style="padding:0.7rem 0.8rem;border-bottom:1px solid #1a1a1a;color:#888;text-align:center;">\${r.size}</td>
                <td style="padding:0.7rem 0.8rem;border-bottom:1px solid #1a1a1a;color:#888;text-align:center;">\${r.color}</td>
                <td style="padding:0.7rem 0.8rem;border-bottom:1px solid #1a1a1a;color:#888;text-align:center;">×\${r.qty}</td>
                <td style="padding:0.7rem 1rem;border-bottom:1px solid #1a1a1a;color:#FF4444;font-weight:700;text-align:right;">\${r.price}</td>
            </tr>\`
        ).join('');

        const specsData = ${jsonForScript(buildSpecsForJs(specsProducts))};
        const specsHtml = specsData.length ? \`
            <div style="margin-top:1.5rem;">
                <div style="font-size:0.68rem;text-transform:uppercase;letter-spacing:1px;font-weight:700;color:#555;margin-bottom:0.5rem;">📋 Especificaciones del Producto</div>
                \${specsData.map(sp => \`
                    \${specsData.length > 1 ? \`<div style="font-size:0.75rem;color:#444;font-weight:700;padding:0.3rem 0;">\${sp.name}</div>\` : ''}
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.4rem;margin-bottom:0.5rem;">
                        \${sp.rows.map(r => \`<div style="background:#0d0d0d;border:1px solid #1e1e1e;border-radius:6px;padding:0.4rem 0.6rem;">
                            <div style="font-size:0.65rem;color:#444;text-transform:uppercase;">\${r[0]}</div>
                            <div style="font-size:0.83rem;color:#aaa;">\${r[1]}</div>
                        </div>\`).join('')}
                    </div>
                    \${sp.notas ? \`<div style="font-size:0.78rem;color:#666;font-style:italic;padding:0.4rem 0.6rem;background:#0d0d0d;border-left:2px solid #333;border-radius:4px;">\${sp.notas}</div>\` : ''}
                \`).join('')}
            </div>\` : '';

        const discountHtml = ${jsonForScript(
          order.discountCode
            ? `<tr><td colspan="4" style="padding:0.7rem 1rem;color:#00CC66;font-size:0.85rem;"><i>🏷 ${order.discountCode} (${order.discountPct}% OFF) — Ahorro: $${money(order.discountSaved)}</i></td></tr>`
            : ''
        )};

        const html = \`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Comprobante de Pedido #${orderId}</title>
<style>
${fs.readFileSync(path.join(__dirname, '../templates/estado_pedido_receipt.css'), 'utf8')}
</style>
</head>
<body>
<div class="wrap">
  <div class="header">
    <div class="logo-text">FakeStyle</div>
    <div class="sub">Streetwear &amp; Oversize</div>
    <div class="order-num">#${orderId}</div>
    <span class="badge" style="background:\${sc}22;color:\${sc};border:1px solid \${sc}44;">${cfg.icon} \${currentStatus}</span>
    <div style="font-size:0.75rem;color:#444;margin-top:0.5rem;">Generado: \${now}</div>
  </div>

  <div class="section-title">📦 Productos del Pedido</div>
  <table>
    <thead><tr><th>Producto</th><th style="text-align:center;">Talla</th><th style="text-align:center;">Color</th><th style="text-align:center;">Cant.</th><th style="text-align:right;">Subtotal</th></tr></thead>
    <tbody>\${productHtml}\${discountHtml}</tbody>
  </table>
  <div style="text-align:right;margin-top:0.6rem;font-size:1.2rem;font-weight:900;color:#FF4444;">
    Total: $${money(order.total)}
  </div>

  \${specsHtml}

  <div class="section-title">🚚 Datos de Entrega</div>
  <div class="info-grid">
    <div class="info-box"><div class="info-label">Cliente</div><div class="info-val">${esc(order.customer ?? '—')}</div></div>
    <div class="info-box"><div class="info-label">Teléfono</div><div class="info-val">${esc(order.phone ?? '—')}</div></div>
    <div class="info-box" style="grid-column:1/-1;"><div class="info-label">Dirección</div><div class="info-val">${esc(order.address ?? '—')}</div></div>
    ${order.notes ? `<div class="info-box" style="grid-column:1/-1;"><div class="info-label">Observaciones</div><div class="info-val" style="color:#888;">${esc(order.notes)}</div></div>` : ''}
  </div>

  <div class="section-title">💳 Pago</div>
  <div class="info-grid">
    <div class="info-box"><div class="info-label">Método</div><div class="info-val" style="color:#00CC66;">✋ Contra entrega</div></div>
    <div class="info-box"><div class="info-label">Fecha del pedido</div><div class="info-val">${esc(order.date ?? '—')}</div></div>
  </div>
  <div class="cod-notice">⏰ ${esc(shippingMsg)}</div>

  <div class="footer">
    <p>Guarda este comprobante para seguimiento y posibles reclamos.</p>
    <p style="margin-top:0.3rem;">Consulta el estado en: <strong style="color:#555;">${esc(selfUrl)}</strong></p>
    <p style="margin-top:0.5rem;">© ${new Date().getFullYear()} FakeStyle — Streetwear &amp; Oversize culture</p>
  </div>
</div>
</body></html>\`;

        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href     = url;
        a.download = 'comprobante_pedido_${orderId}.html';
        a.click();
        URL.revokeObjectURL(url);
    }
    </script>

</div>

<footer class="page-footer">
    <p>© ${new Date().getFullYear()} FakeStyle — Streetwear &amp; Oversize culture. &nbsp;·&nbsp; <a href="index.html">Volver al catálogo</a></p>
</footer>

</body>
</html>`;

  send(res, html);
}

function buildProductRows(order: any) {
  if (order.itemsArray && order.itemsArray.length > 1) {
    return order.itemsArray.map((item: any) => ({
      n: 0,
      name: item.name ?? '—',
      size: item.size ?? '—',
      color: item.color ?? '—',
      qty: Number(item.qty ?? 1),
      price: '$' + money(Number(item.unitPrice ?? 0) * Number(item.qty ?? 1)),
    }));
  }
  return [
    {
      n: 1,
      name: order.items ?? '—',
      size: order.size ?? '—',
      color: order.color ?? '—',
      qty: Number(order.quantity ?? 1),
      price: '$' + money(order.total),
    },
  ];
}

function buildSpecsForJs(specsProducts: any[]) {
  const out: Array<{ name: string; rows: [string, string][]; notas: string }> = [];
  for (const sp of specsProducts) {
    const rows: [string, string][] = [];
    if (sp.material) rows.push(['Material', sp.material]);
    if (sp.gramaje) rows.push(['Gramaje', sp.gramaje]);
    if (sp.acabado) rows.push(['Acabado', sp.acabado]);
    if (sp.origen) rows.push(['Confección', sp.origen]);
    if (sp.cuidado) rows.push(['Lavado', sp.cuidado]);
    if (rows.length) out.push({ name: sp.name ?? '', rows, notas: sp.specNotas ?? '' });
  }
  return out;
}

function send(res: ServerResponse, html: string) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(html);
}
