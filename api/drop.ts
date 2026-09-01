// ═══════════════════════════════════════════════════════════════
// FakeStyle | api/drop.ts
// Reescritura 1:1 de drop.php (landing pública de un Drop / producto).
// vercel.json reescribe /drop.php → /api/drop, así que los enlaces
// existentes (drop.php?id=123) del frontend siguen funcionando.
//
// El CSS estático se carga verbatim desde templates/drop.css y las
// funciones JS de compartir/analytics desde templates/drop.functions.js
// — se copiaron tal cual del original, cero riesgo de transcripción.
// ═══════════════════════════════════════════════════════════════
import type { IncomingMessage, ServerResponse } from 'http';
import fs from 'fs';
import path from 'path';
import { getDB } from '../lib/db';
import { getSystemConfig } from '../lib/system';
import { readSession, writeSession } from '../lib/session';
import { esc, money, nl2br, jsonForScript, safeJson, sendHtml } from '../lib/render';

const CSS_STATIC = fs.readFileSync(path.join(__dirname, '../templates/drop.css'), 'utf8');
const JS_STATIC = fs.readFileSync(path.join(__dirname, '../templates/drop.functions.js'), 'utf8');

const COLOR_DOT_MAP: Record<string, string> = {
  negro: '#111111', black: '#111111', blanco: '#f0f0f0', white: '#f0f0f0',
  rojo: '#CC0000', red: '#CC0000', azul: '#2b4a8f', blue: '#2b4a8f',
  verde: '#2d6a4f', green: '#2d6a4f', gris: '#555555', grey: '#555555',
  gray: '#555555', beige: '#c8b89a', washed: '#2a2a2a', vintage: '#7a7a7a',
  acid: '#4a5c6a', morado: '#6a2d8f', purple: '#6a2d8f', amarillo: '#d4a017',
  yellow: '#d4a017', cafe: '#6b3a2a', brown: '#6b3a2a', lavender: '#9b72cf',
  sand: '#c2a878',
};



interface ProductRow {
  id: number;
  name: string;
  category: string;
  price: string;
  stock: number;
  is_limited: boolean;
  start_date: string | null;
  end_date: string | null;
  status: string;
  description: string | null;
  img: string | null;
  sizes: string | null;
  colors: string | null;
  material: string | null;
  gramaje: string | null;
  acabado: string | null;
  origen: string | null;
  cuidado: string | null;
  spec_notas: string | null;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '', `http://${req.headers.host}`);
  const productId = parseInt(url.searchParams.get('id') ?? '0', 10) || 0;

  const db = getDB();
  let product: (ProductRow & { sizesArr: string[]; colorsArr: any[] }) | null = null;
  let related: Array<{ id: number; name: string; category: string; price: string; stock: number; img: string | null }> = [];
  let system: Record<string, any> = {};

  if (productId > 0) {
    try {
      system = await getSystemConfig(db);
      const { rows } = await db.query<ProductRow>('SELECT * FROM fs_products WHERE id = $1 LIMIT 1', [productId]);
      const row = rows[0];
      if (row) {
        product = {
          ...row,
          sizesArr: safeJson(row.sizes, []),
          colorsArr: safeJson(row.colors, []),
        };
        const rel = await db.query(
          `SELECT id, name, category, price, stock, img FROM fs_products
           WHERE id != $1 AND category = $2 AND status = 'Activo'
           ORDER BY RANDOM() LIMIT 3`,
          [productId, product.category ?? '']
        );
        related = rel.rows;
      }
    } catch (e) {
      console.error('drop.ts DB error:', e);
    }
  }

  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0] ?? 'https';
  const siteUrl = `${proto}://${req.headers.host ?? 'localhost'}`;

  const ogTitle = product ? esc(product.name || 'Drop FakeStyle') : 'FakeStyle — Streetwear & Oversize';
  const ogDesc = product
    ? esc((product.description ?? '').slice(0, 200))
    : 'Descubre los mejores drops de streetwear oversize.';
  const ogImgDynamic = `${siteUrl}/api/og-image?id=${productId}`;
  const ogImgFallback =
    product && product.img
      ? (product.img.startsWith('http') ? product.img : `${siteUrl}/${product.img.replace(/^\//, '')}`)
      : `${siteUrl}/uploads/og_default.jpg`;
  const ogImg = product ? ogImgDynamic : ogImgFallback;
  const ogUrl = `${siteUrl}/drop.php?id=${productId}`;
  const ogPrice = product ? money(product.price) : '0.00';
  const isSoldOut = product ? Number(product.stock ?? 0) <= 0 : true;
  const logoUrl = system.activeLogo ?? '';

  // ── Analytics: registrar vista del drop (deduplicado por sesión) ──
  if (product && productId > 0) {
    const session = await readSession(req);
    const key = `view_drop_${productId}`;
    const last = (session as any)[key] as number | undefined;
    if (!last || Date.now() - last > 600_000) {
      (session as any)[key] = Date.now();
      await writeSession(res, session);
      try {
        const today = new Date().toISOString().slice(0, 10);
        await db.query(
          `INSERT INTO fs_analytics (product_id, event_type, event_date, count)
           VALUES ($1, 'view', $2, 1)
           ON CONFLICT (product_id, event_type, event_date) DO UPDATE SET count = fs_analytics.count + 1`,
          [productId, today]
        );
      } catch (e) {
        console.error('drop.ts analytics error:', e);
      }
    }
  }

  const endDate = product?.end_date ?? '';
  const startDate = product?.start_date ?? '';
  const isLimited = !!product?.is_limited;
  const hasCountdown = isLimited && !!endDate;

  const theme = system.theme ?? {};
  const accent = theme.accentColor ?? '#FF0000';
  const bgColor = theme.bgColor ?? '#000000';
  const textCol = theme.textColor ?? '#FFFFFF';
  const surface = theme.surfaceColor ?? '#111111';
  const border = theme.borderColor ?? '#222222';

  // ── HEAD ──────────────────────────────────────────────────────
  let html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${ogTitle} | FakeStyle</title>

<meta property="og:type" content="product">
<meta property="og:site_name" content="FakeStyle">
<meta property="og:title" content="${ogTitle}">
<meta property="og:description" content="${ogDesc}">
<meta property="og:image" content="${esc(ogImg)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${esc(ogUrl)}">
${product ? `<meta property="product:price:amount" content="${ogPrice}">
<meta property="product:price:currency" content="USD">
<meta property="product:availability" content="${isSoldOut ? 'out of stock' : 'in stock'}">` : ''}

<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${ogTitle}">
<meta name="twitter:description" content="${ogDesc}">
<meta name="twitter:image" content="${esc(ogImg)}">

<meta name="description" content="${ogDesc}">
<link rel="canonical" href="${esc(ogUrl)}">

<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Outfit:wght@400;700;900&family=DM+Sans:wght@300;400;600&display=swap" rel="stylesheet">
<script src="https://unpkg.com/@phosphor-icons/web@2.1.1"></scr` + `ipt>

<style>
:root {
  --accent:  ${esc(accent)};
  --bg:      ${esc(bgColor)};
  --text:    ${esc(textCol)};
  --surface: ${esc(surface)};
  --border:  ${esc(border)};
}
/* Light Mode theme vars for the drop page */
[data-theme="light"] {
  --bg:      #FFFFFF;
  --text:    #111111;
  --surface: #F6F7F9;
  --border:  #E5E7EB;
}
${CSS_STATIC}
</style>
<script>
/* ── Apply saved theme before first paint to avoid flash ── */
(function(){
  var t = localStorage.getItem('fs_theme');
  if (!t) {
    try { t = JSON.parse(localStorage.getItem('fs_splash_theme') || '{}').theme || ''; } catch(e){}
  }
  if (t === 'light') document.documentElement.setAttribute('data-theme','light');
})();
</script>
</head>
<body>

<nav class="navbar">
    <a href="index.html" class="nav-back"><i class="ph ph-arrow-left"></i> Volver al catálogo</a>
    ${logoUrl
      ? `<a href="index.html"><img src="${esc(logoUrl)}" alt="FakeStyle" style="height:32px;object-fit:contain;"></a>`
      : `<a href="index.html" class="logo">Fake<span>Style</span>.</a>`}
    <button id="drop-theme-btn" onclick="(function(){
      var html=document.documentElement;
      var next=html.getAttribute('data-theme')==='light'?'dark':'light';
      html.setAttribute('data-theme',next==='dark'?'':next);
      if(next==='dark')html.removeAttribute('data-theme');
      else html.setAttribute('data-theme',next);
      localStorage.setItem('fs_theme',next);
      var icon=document.getElementById('drop-theme-icon');
      if(icon)icon.className=next==='light'?'ph ph-moon':'ph ph-sun';
    })()" style="background:transparent;border:none;cursor:pointer;color:var(--text);font-size:1.3rem;padding:0.5rem;display:flex;align-items:center;border-radius:8px;transition:background 0.2s;" title="Cambiar tema" onmouseover="this.style.background='rgba(128,128,128,0.1)'" onmouseout="this.style.background='transparent'">
      <i id="drop-theme-icon" class="ph ph-sun"></i>
    </button>
</nav>
`;

  if (!product) {
    html += `
<div class="container">
    <div class="not-found">
        <h1>Drop no encontrado</h1>
        <p style="color:#555;margin-bottom:2rem;">El drop que buscas no existe o fue retirado del catálogo.</p>
        <a href="index.html" style="display:inline-flex;align-items:center;gap:0.5rem;background:${esc(accent)};color:#fff;padding:0.8rem 1.8rem;border-radius:8px;font-family:'Outfit',sans-serif;font-weight:700;text-transform:uppercase;"><i class="ph ph-storefront"></i> Ver catálogo</a>
    </div>
</div>
</body>
</html>`;
    sendHtml(res, html);
    return;
  }

  const stock = Number(product.stock ?? 0);

  let badges = '';
  if (isSoldOut) {
    badges = `<span class="badge badge-soldout"><i class="ph ph-x-circle"></i> Sold Out</span>`;
  } else {
    badges = `<span class="badge badge-drop"><i class="ph ph-tag"></i> Drop</span>`;
    if (isLimited) badges += `<span class="badge badge-limited"><i class="ph ph-lightning"></i> Limitado</span>`;
    if (stock <= 5) badges += `<span class="badge" style="background:rgba(255,204,0,0.2);color:#FFCC00;border:1px solid rgba(255,204,0,0.3);">⚠ Pocas unidades</span>`;
  }

  let stockBar = '';
  if (isSoldOut) {
    stockBar = `<span class="stock-indicator" style="background:#FF3333;"></span><span class="stock-text" style="color:#FF3333;">Sin stock disponible</span>`;
  } else if (stock <= 5) {
    stockBar = `<span class="stock-indicator" style="background:#FFCC00;animation:pulse 1.5s infinite;"></span><span class="stock-text" style="color:#FFCC00;">¡Solo ${stock} unidades disponibles!</span>`;
  } else {
    stockBar = `<span class="stock-indicator" style="background:#00CC66;"></span><span class="stock-text" style="color:#00CC66;">Disponible — ${stock} unidades</span>`;
  }

  const countdownHtml = hasCountdown
    ? `<div class="countdown-box">
                <div class="countdown-label"><i class="ph ph-timer"></i> Cierre del Drop</div>
                <div class="countdown-timer">
                    <div class="count-unit"><span class="count-num" id="cd-d">--</span><span class="count-lbl">Días</span></div>
                    <div class="count-unit"><span class="count-num" id="cd-h">--</span><span class="count-lbl">Horas</span></div>
                    <div class="count-unit"><span class="count-num" id="cd-m">--</span><span class="count-lbl">Min</span></div>
                    <div class="count-unit"><span class="count-num" id="cd-s">--</span><span class="count-lbl">Seg</span></div>
                </div>
            </div>`
    : '';

  const sizesHtml =
    product.sizesArr && product.sizesArr.length
      ? `<div>
                <div class="specs-title"><i class="ph ph-ruler"></i> Tallas disponibles</div>
                <div class="sizes-row">${product.sizesArr.map((sz) => `<span class="size-chip">${esc(sz)}</span>`).join('')}</div>
            </div>`
      : '';

  const colorsHtml =
    product.colorsArr && product.colorsArr.length
      ? `<div>
                <div class="specs-title"><i class="ph ph-palette"></i> Colores disponibles</div>
                <div class="sizes-row">${product.colorsArr
                  .map((co: any) => {
                    const cName = typeof co === 'object' ? co.name ?? '' : co;
                    const cObs = typeof co === 'object' ? co.obs ?? '' : '';
                    const cHex = typeof co === 'object' ? co.hex ?? '' : '';
                    const key = String(cName).toLowerCase();
                    let dot = '#555555';
                    if (cHex && /^#[0-9A-Fa-f]{6}$/.test(cHex)) {
                      dot = cHex.toLowerCase();
                    } else {
                      for (const [k, v] of Object.entries(COLOR_DOT_MAP)) {
                        if (key.includes(k)) { dot = v; break; }
                      }
                    }
                    return `<span class="color-chip" title="${esc(cObs)}"><span class="color-dot" style="background:${dot};"></span> ${esc(cName)}</span>`;
                  })
                  .join('')}</div>
            </div>`
      : '';

  const specFields: Array<[string, string]> = [
    ['Material', product.material ?? ''],
    ['Gramaje', product.gramaje ?? ''],
    ['Acabado', product.acabado ?? ''],
    ['Confección', product.origen ?? ''],
    ['Lavado', product.cuidado ?? ''],
  ];
  const hasSpecs = specFields.some(([, v]) => v) || !!product.spec_notas;
  const specsHtml = hasSpecs
    ? `<div class="specs-block">
                <div class="specs-title"><i class="ph ph-clipboard-text"></i> Especificaciones Técnicas</div>
                ${specFields
                  .filter(([, v]) => v)
                  .map(([lbl, val]) => `<div class="spec-row"><span class="spec-label">${lbl}</span><span class="spec-val">${esc(val)}</span></div>`)
                  .join('')}
                ${product.spec_notas ? `<div style="margin-top:0.6rem;padding:0.5rem 0.7rem;background:rgba(255,255,255,0.03);border-radius:6px;font-size:0.8rem;color:#666;font-style:italic;">${esc(product.spec_notas)}</div>` : ''}
            </div>`
    : '';

  const ctaHtml = isSoldOut
    ? `<button class="btn-order soldout" disabled><i class="ph ph-x-circle"></i> SOLD OUT — Sin Stock</button>`
    : `<a href="index.html?open=${productId}" class="btn-order" id="btn-main-order" onclick="trackCTAClick()"><i class="ph ph-bag"></i> Realizar Pedido</a>`;

  const shippingMsg = system.shippingMessage ?? 'Los envíos con pago contra entrega dependen de la ubicación y se realizan en un plazo máximo de 4 a 5 días.';

  const relatedHtml = related.length
    ? `<div class="related-section">
        <div class="related-title"><i class="ph ph-squares-four"></i> También te puede gustar</div>
        <div class="related-grid">
            ${related
              .map(
                (rp) => `<a href="drop.php?id=${rp.id}" class="related-card">
                <img src="${esc(rp.img ?? '')}" alt="${esc(rp.name ?? '')}" onerror="this.src='https://placehold.co/300x400/111/333?text=FS'">
                <div class="related-card-info">
                    <div class="related-card-name">${esc(rp.name ?? '')}</div>
                    <div class="related-card-price">$${money(rp.price)}</div>
                </div>
            </a>`
              )
              .join('')}
        </div>
    </div>`
    : '';

  const stickyHtml = isSoldOut
    ? `<span class="sticky-cta-btn soldout"><i class="ph ph-x-circle"></i> Sold Out</span>`
    : `<a href="index.html?open=${productId}" class="sticky-cta-btn"><i class="ph ph-bag"></i> Pedir Ahora</a>`;

  html += `
<div class="container">
    <div class="drop-grid">
        <div>
            <div class="drop-img-wrap">
                <img src="${esc(product.img ?? '')}" alt="${esc(product.name ?? '')}" onerror="this.src='https://placehold.co/500x625/111/333?text=FakeStyle'">
                <div class="drop-badge">${badges}</div>
            </div>
        </div>
        <div class="drop-info">
            <div>
                <div class="drop-category">${esc(product.category ?? '')}</div>
                <h1 class="drop-name">${esc(product.name ?? '')}</h1>
            </div>
            <div class="drop-price">$${money(product.price)}</div>
            <div class="stock-bar">${stockBar}</div>
            <p class="drop-desc">${nl2br(esc(product.description ?? ''))}</p>
            ${countdownHtml}
            ${sizesHtml}
            ${colorsHtml}
            ${specsHtml}
            ${ctaHtml}
            <div class="shipping-notice"><i class="ph ph-truck"></i><span>${esc(shippingMsg)}</span></div>
            <div>
                <div class="specs-title" style="margin-bottom:0.6rem;"><i class="ph ph-share-network"></i> Compartir este Drop</div>
                <div class="btn-share-row">
                    <button class="btn-share fb" onclick="shareFacebook()"><i class="ph ph-facebook-logo"></i> Facebook</button>
                    <button class="btn-share ig" onclick="shareInstagram()"><i class="ph ph-instagram-logo"></i> Instagram</button>
                    <button class="btn-share tt" onclick="shareTikTok()"><i class="ph ph-tiktok-logo"></i> TikTok</button>
                    <button class="btn-share copy" id="btn-copy-link" onclick="copyLink()"><i class="ph ph-link"></i> Copiar link</button>
                </div>
            </div>
        </div>
    </div>
    ${relatedHtml}
</div>

<footer class="footer">
    <div style="display:flex;flex-direction:column;align-items:center;gap:0.75rem;">
        ${logoUrl
          ? `<a href="index.html" style="display:inline-flex;align-items:center;opacity:0.75;transition:opacity 0.2s;" onmouseover="this.style.opacity='1'" onmouseout="this.style.opacity='0.75'"><img src="${esc(logoUrl)}" alt="Logo" style="height:36px;width:auto;max-width:140px;object-fit:contain;filter:brightness(0.85);"></a>`
          : `<a href="index.html" style="display:inline-flex;align-items:center;justify-content:center;width:46px;height:46px;border-radius:50%;background:#111;border:1px solid rgba(255,255,255,0.1);font-family:'Bebas Neue',sans-serif;font-size:1.2rem;letter-spacing:2px;color:#555;text-decoration:none;">JC</a>`}
        <p>© ${new Date().getFullYear()} FakeStyle &nbsp;·&nbsp; <a href="index.html">Ver catálogo completo</a></p>
    </div>
</footer>

<div class="sticky-cta" id="sticky-cta">
    <div class="sticky-cta-info">
        <div class="sticky-cta-name">${esc(product.name ?? '')}</div>
        <div class="sticky-cta-price">$${money(product.price)}</div>
    </div>
    ${stickyHtml}
</div>

<style>
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
</style>

<script>
const dropUrl  = ${jsonForScript(ogUrl)};
const dropName = ${jsonForScript(ogTitle)};
const dropDesc = ${jsonForScript(ogDesc.slice(0, 100))};
const dropId   = ${productId};

/* ── Sync theme icon on load ── */
(function(){
  var icon = document.getElementById('drop-theme-icon');
  var isLight = document.documentElement.getAttribute('data-theme') === 'light';
  if (icon) icon.className = isLight ? 'ph ph-moon' : 'ph ph-sun';
})();

${JS_STATIC}
${hasCountdown
  ? `(function countdown() {
    const end = new Date('${esc(endDate)}T23:59:59').getTime();
    function tick() {
        const now  = Date.now();
        const diff = end - now;
        if (diff <= 0) {
            ['cd-d','cd-h','cd-m','cd-s'].forEach(id => { const el = document.getElementById(id); if(el) el.textContent='00'; });
            return;
        }
        const d = Math.floor(diff/86400000);
        const h = Math.floor((diff%86400000)/3600000);
        const m = Math.floor((diff%3600000)/60000);
        const s = Math.floor((diff%60000)/1000);
        const pad = n => String(n).padStart(2,'0');
        const set = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = pad(v); };
        set('cd-d',d); set('cd-h',h); set('cd-m',m); set('cd-s',s);
        setTimeout(tick, 1000);
    }
    tick();
})();`
  : ''}
</script>
</body>
</html>`;

  sendHtml(res, html);
}


