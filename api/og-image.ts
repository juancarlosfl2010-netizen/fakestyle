// ═══════════════════════════════════════════════════════════════
// FakeStyle | api/og-image.ts — Reescritura de api/og-image.php
//
// ADAPTACIÓN NECESARIA: PHP usaba la extensión GD (bitmaps + fuente
// pixelada nativa). Node no tiene GD; aquí se compone el mismo
// layout (panel oscuro + imagen del producto + panel de info) como
// SVG y se rasteriza a PNG con 'sharp' (ya usada en upload.ts). El
// resultado visual es equivalente: mismas proporciones 1200×630,
// mismo split de paneles, mismos textos y colores del tema.
// ═══════════════════════════════════════════════════════════════
import type { IncomingMessage, ServerResponse } from 'http';
import sharp from 'sharp';
import { getDB } from '../lib/db';
import { getSystemConfig } from '../lib/system';
import { esc } from '../lib/render';

const W = 1200;
const H = 630;
const SPLIT_X = 500;

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    if (line && line.length + word.length + 1 > maxChars) {
      lines.push(line.trim());
      line = word;
    } else {
      line += (line ? ' ' : '') + word;
    }
  }
  if (line) lines.push(line.trim());
  return lines;
}

async function fetchImageAsDataUri(src: string, req: IncomingMessage): Promise<string | null> {
  try {
    let url = src;
    if (!src.startsWith('http')) {
      const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0] ?? 'https';
      url = `${proto}://${req.headers.host}/${src.replace(/^\//, '')}`;
    }
    const resp = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!resp.ok) return null;
    const buf = Buffer.from(await resp.arrayBuffer());
    // Reencuadrar/recortar a 500x630 (cover) para que quepa en el panel izquierdo
    const resized = await sharp(buf).resize(500, 630, { fit: 'cover' }).png().toBuffer();
    return `data:image/png;base64,${resized.toString('base64')}`;
  } catch {
    return null;
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '', `http://${req.headers.host}`);
  const productId = parseInt(url.searchParams.get('id') ?? '0', 10) || 0;
  const nocache = url.searchParams.has('nocache');

  const db = getDB();
  let product: any = null;
  let system: Record<string, any> = {};

  if (productId > 0) {
    try {
      system = await getSystemConfig(db);
      const { rows } = await db.query(
        'SELECT id, name, category, price, stock, img, description FROM fs_products WHERE id = $1 LIMIT 1',
        [productId]
      );
      product = rows[0] ?? null;
    } catch (e) {
      console.error('og-image.ts DB error:', e);
    }
  }

  const name = product ? product.name || 'Drop FakeStyle' : 'FakeStyle';
  const price = product ? `$${(Number(product.price) || 0).toFixed(2)}` : '';
  const category = product ? product.category || 'STREETWEAR' : 'STREETWEAR OVERSIZE';
  const stock = product ? Number(product.stock ?? 0) : 0;
  const imgSrc = product ? product.img || '' : '';

  const theme = system.theme ?? {};
  const accent = theme.accentColor ?? '#FF0000';
  const bgDark = theme.bgColor ?? '#000000';
  const surface = theme.surfaceColor ?? '#111111';

  let stockColor = '#00CC66';
  let stockText = 'DISPONIBLE';
  if (stock <= 0) {
    stockColor = '#FF3333';
    stockText = 'SOLD OUT';
  } else if (stock <= 5) {
    stockColor = '#FFCC00';
    stockText = `ULTIMAS ${stock} UNIDADES`;
  }

  const imgDataUri = imgSrc ? await fetchImageAsDataUri(imgSrc, req) : null;

  const nameLines = wrapText(name.toUpperCase(), 22);
  let infoY = 60 + 70;
  const nameSvg = nameLines
    .map((line, i) => `<text x="${SPLIT_X + 48}" y="${infoY + i * 44}" font-size="38" font-weight="900" fill="#ffffff" font-family="Arial, sans-serif">${esc(line)}</text>`)
    .join('');
  infoY += nameLines.length * 44 + 30;

  const priceY = infoY;
  infoY += 90;

  const stockY = infoY;
  infoY += 40;

  let descSvg = '';
  if (product?.description) {
    const desc = product.description.length > 80 ? product.description.slice(0, 80) + '...' : product.description;
    const descLines = wrapText(desc, 40).slice(0, 3);
    descSvg = descLines
      .map((line, i) => `<text x="${SPLIT_X + 48}" y="${infoY + 25 + i * 24}" font-size="16" fill="#888888" font-family="Arial, sans-serif">${esc(line)}</text>`)
      .join('');
  }

  const leftPanel = imgDataUri
    ? `<image x="0" y="0" width="${SPLIT_X}" height="${H}" href="${imgDataUri}" preserveAspectRatio="xMidYMid slice"/>
       <rect x="0" y="0" width="${SPLIT_X}" height="${H}" fill="url(#fadeGrad)"/>`
    : `<rect x="0" y="0" width="${SPLIT_X}" height="${H}" fill="#141414"/>
       <text x="${SPLIT_X / 2}" y="${H / 2}" font-size="42" font-weight="900" fill="${accent}" text-anchor="middle" font-family="Arial, sans-serif">FAKESTYLE</text>`;

  const catText = category.toUpperCase();
  const catW = catText.length * 10 + 24;

  const svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="fadeGrad" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="${W}" height="${H}" fill="${bgDark}"/>
  ${leftPanel}
  <rect x="${SPLIT_X}" y="0" width="${W - SPLIT_X}" height="${H}" fill="${surface}"/>
  <rect x="${SPLIT_X}" y="0" width="4" height="${H}" fill="${accent}"/>

  <rect x="20" y="20" width="${catW}" height="34" rx="4" fill="${accent}"/>
  <text x="32" y="43" font-size="16" font-weight="700" fill="#ffffff" font-family="Arial, sans-serif" letter-spacing="1">${esc(catText)}</text>

  <text x="${SPLIT_X + 48}" y="98" font-size="34" font-weight="900" fill="#ffffff" font-family="Arial, sans-serif">Fake<tspan fill="${accent}">Style.</tspan></text>
  <rect x="${SPLIT_X + 48}" y="118" width="60" height="3" fill="${accent}"/>

  ${nameSvg}

  <rect x="${SPLIT_X + 48}" y="${priceY}" width="180" height="50" fill="${accent}"/>
  <text x="${SPLIT_X + 64}" y="${priceY + 33}" font-size="26" font-weight="900" fill="#ffffff" font-family="Arial, sans-serif">${esc(price)}</text>

  <circle cx="${SPLIT_X + 54}" cy="${stockY + 7}" r="5" fill="${stockColor}"/>
  <text x="${SPLIT_X + 68}" y="${stockY + 13}" font-size="16" font-weight="700" fill="${stockColor}" font-family="Arial, sans-serif">${esc(stockText)}</text>

  ${descSvg}

  <rect x="${SPLIT_X + 4}" y="${H - 55}" width="${W - SPLIT_X - 4}" height="55" fill="#000000"/>
  <text x="${SPLIT_X + 48}" y="${H - 25}" font-size="14" fill="#888888" font-family="Arial, sans-serif">fakestyle.com</text>
  <rect x="${W - 172}" y="${H - 49}" width="152" height="36" fill="${accent}"/>
  <text x="${W - 156}" y="${H - 25}" font-size="16" font-weight="700" fill="#ffffff" font-family="Arial, sans-serif">VER DROP →</text>

  <text x="20" y="${H - 16}" font-size="13" fill="#ffffff" opacity="0.35" font-family="Arial, sans-serif">FakeStyle</text>
</svg>`;

  try {
    const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 6 }).toBuffer();

    res.statusCode = 200;
    res.setHeader('Content-Type', 'image/png');
    if (!nocache) {
      const cacheKey = `og_${productId}_${new Date().toISOString().slice(0, 10)}`;
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('ETag', `"${cacheKey}"`);
      if (req.headers['if-none-match'] === `"${cacheKey}"`) {
        res.statusCode = 304;
        res.end();
        return;
      }
    } else {
      res.setHeader('Cache-Control', 'no-cache');
    }
    res.end(png);
  } catch (e) {
    console.error('og-image.ts render error:', e);
    res.statusCode = 302;
    res.setHeader('Location', 'https://placehold.co/1200x630/000000/FF0000?text=FakeStyle');
    res.end();
  }
}
