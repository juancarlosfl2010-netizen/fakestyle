// ═══════════════════════════════════════════════════════════════
// FakeStyle | lib/fakepdf.ts
// Reescritura 1:1 de api/FakePDF.php — genera el PDF del pedido
// escribiendo el formato PDF 1.4 byte a byte, SIN dependencias
// externas (sin Puppeteer/headless browser). Misma disposición,
// mismos colores, mismos textos y tabla de productos que el original.
//
// (El PHP original tenía un segundo motor opcional con Dompdf si
// Composer estaba instalado; aquí se usa siempre este motor puro,
// que era además el fallback garantizado del PHP original en
// cualquier hosting sin `vendor/`.)
// ═══════════════════════════════════════════════════════════════

const PAGE_W = 595.28; // A4 en puntos
const PAGE_H = 841.89;
const MARGIN = 50.0;
const ACCENT: [number, number, number] = [0.8, 0.0, 0.0];

export interface PdfOrder {
  id: number | string;
  date?: string;
  status?: string;
  customer?: string;
  phone?: string;
  shippingZone?: string;
  address?: string;
  notes?: string;
  discountCode?: string;
  discountSaved?: number;
  shippingCost?: number;
  total?: number;
  paymentMethod?: string;
}
export interface PdfItem {
  name?: string;
  size?: string;
  color?: string;
  qty?: number;
  quantity?: number;
  unitPrice?: number;
  price?: number;
}
export interface PdfSystem {
  siteName?: string;
  shippingMessage?: string;
}

function wrapText(s: string, chars: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).length > chars && line !== '') {
      lines.push(line.trim());
      line = w;
    } else {
      line += (line ? ' ' : '') + w;
    }
  }
  if (line) lines.push(line.trim());
  return lines.length ? lines : [''];
}

function truncate(s: string, max: number): string {
  return [...s].length > max ? [...s].slice(0, max - 1).join('') + '…' : s;
}

/** Aproxima iconv('UTF-8','CP1252//TRANSLIT//IGNORE') + escapado PDF.
 *  Conserva acentos (á é í ó ú ñ ü) y signos comunes, ya que la fuente
 *  usa /WinAnsiEncoding (CP1252). Los caracteres sin equivalente → '?'.
 *  El valor es el BYTE CP1252 (0x80–0x9F) ya que el buffer se codifica
 *  como latin1 (cada char <=0xFF se vuelca a ese byte). */
const CP1252_MAP: Record<string, string> = {
  '€': '\u0080', '‚': '\u0082', 'ƒ': '\u0083', '„': '\u0084', '…': '\u0085',
  '†': '\u0086', '‡': '\u0087', 'ˆ': '\u0088', '‰': '\u0089', 'Š': '\u008A',
  '‹': '\u008B', 'Œ': '\u008C', 'Ž': '\u008E', '‘': '\u0091', '’': '\u0092',
  '“': '\u0093', '”': '\u0094', '•': '\u0095', '–': '\u0096', '—': '\u0097',
  '˜': '\u0098', '™': '\u0099', 'š': '\u009A', '›': '\u009B', 'œ': '\u009C',
  'ž': '\u009E', 'Ÿ': '\u009F',
};
function pdfStr(s: string): string {
  let out = '';
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (cp <= 0xff) {
      out += ch; // ya está en el rango Latin-1 (incluye acentos)
    } else {
      out += CP1252_MAP[ch] ?? '?'; // intenta mapear a CP1252, si no → '?'
    }
  }
  return out.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

class PdfBuilder {
  private buffer = '';
  private objCount = 0;
  private offsets: number[] = [];

  addObj(dict: string): void {
    this.objCount++;
    this.offsets.push(Buffer.byteLength(this.buffer, 'latin1'));
    this.buffer += `${this.objCount} 0 obj\n${dict}\nendobj\n`;
  }

  addStreamObj(stream: string): void {
    this.objCount++;
    this.offsets.push(Buffer.byteLength(this.buffer, 'latin1'));
    const len = Buffer.byteLength(stream, 'latin1');
    this.buffer += `${this.objCount} 0 obj\n<<\n/Length ${len}\n>>\nstream\n${stream}\nendstream\nendobj\n`;
  }

  build(pageContents: string[]): Buffer {
    this.buffer = '%PDF-1.4\n';
    this.objCount = 0;
    this.offsets = [];

    const N = pageContents.length;
    this.addObj('<<\n/Type /Catalog\n/Pages 2 0 R\n>>');

    const kids: string[] = [];
    for (let i = 0; i < N; i++) kids.push(`${3 + 2 * i} 0 R`);
    this.addObj(`<<\n/Type /Pages\n/Kids [${kids.join(' ')}]\n/Count ${N}\n>>`);

    for (let i = 0; i < N; i++) {
      const pageObj = 3 + 2 * i;
      const contentObj = 4 + 2 * i;
      this.addObj(
        `<<\n/Type /Page\n/Parent 2 0 R\n/MediaBox [0 0 ${PAGE_W} ${PAGE_H}]\n/Contents ${contentObj} 0 R\n` +
          `/Resources <<\n  /Font <<\n    /F1 ${2 * N + 3} 0 R\n    /F2 ${2 * N + 4} 0 R\n  >>\n>>\n>>`
      );
      this.addStreamObj(pageContents[i]);
    }

    this.addObj('<<\n/Type /Font\n/Subtype /Type1\n/BaseFont /Helvetica\n/Encoding /WinAnsiEncoding\n>>');
    this.addObj('<<\n/Type /Font\n/Subtype /Type1\n/BaseFont /Helvetica-Bold\n/Encoding /WinAnsiEncoding\n>>');

    const xrefOffset = Buffer.byteLength(this.buffer, 'latin1');
    this.buffer += 'xref\n';
    this.buffer += `0 ${this.objCount + 1}\n`;
    this.buffer += '0000000000 65535 f \n';
    for (const off of this.offsets) {
      this.buffer += String(off).padStart(10, '0') + ' 00000 n \n';
    }
    this.buffer += `trailer\n<<\n/Size ${this.objCount + 1}\n/Root 1 0 R\n>>\n`;
    this.buffer += `startxref\n${xrefOffset}\n%%EOF\n`;

    return Buffer.from(this.buffer, 'latin1');
  }
}

export function buildOrderPdf(order: PdfOrder, items: PdfItem[], system: PdfSystem = {}): Buffer {
  const M = MARGIN;
  const W = PAGE_W;
  const H = PAGE_H;
  const CW = W - 2 * M;
  const pages: string[] = [];
  let pageOps: string[] = [];
  let y = H - M;
  const paymentLabel = order.paymentMethod || 'Contra entrega';

  const flushPage = () => { pages.push(pageOps.join('\n')); pageOps = []; y = H - M; };

  const text = (x: number, yy: number, t: string, size = 10, bold = false, color: [number, number, number] = [0, 0, 0]) => {
    const font = bold ? '/F2' : '/F1';
    const [r, g, b] = color;
    pageOps.push(`BT ${font} ${size} Tf ${r} ${g} ${b} rg ${x} ${yy} Td (${pdfStr(t)}) Tj ET`);
  };
  const line = (x1: number, y1: number, x2: number, y2: number, w = 0.5, color: [number, number, number] = [0.2, 0.2, 0.2]) => {
    const [r, g, b] = color;
    pageOps.push(`${r} ${g} ${b} RG ${w} w ${x1} ${y1} m ${x2} ${y2} l S`);
  };
  const rect = (x: number, yy: number, w: number, h: number, fill: [number, number, number] = [0.95, 0.95, 0.95]) => {
    const [r, g, b] = fill;
    pageOps.push(`${r} ${g} ${b} rg ${x} ${yy} ${w} ${h} re f`);
  };

  const drawWatermark = () => {
    pageOps.push(`BT /F2 52 Tf 0.95 0.95 0.95 rg 0.97 0.00 -0.00 0.97 ${M + 60} ${H / 2 - 20} Tm (FAKESTYLE) Tj ET`);
  };
  const drawFooter = () => {
    const footerY = 28;
    line(M, footerY + 14, W - M, footerY + 14, 0.3, [0.8, 0.8, 0.8]);
    text(M, footerY + 6, 'Guarda este comprobante para seguimiento y posibles reclamos.', 7, false, [0.6, 0.6, 0.6]);
    text(W - M - 80, footerY + 6, `© ${new Date().getFullYear()} FakeStyle`, 7, false, [0.6, 0.6, 0.6]);
  };

  // ── ENCABEZADO ─────────────────────────────────────────────
  const drawHeader = () => {
    rect(M, y - 28, CW, 28, ACCENT);
    const siteName = (system.siteName ?? 'FAKESTYLE').toUpperCase();
    text(M + 8, y - 20, siteName, 20, true, [1, 1, 1]);
    text(M + 8, y - 32, 'Streetwear & Oversize', 8, false, [1, 0.7, 0.7]);
    const ordId = `#${order.id ?? '—'}`;
    const pageInfo = pages.length > 0 ? `  (pág. ${pages.length + 1})` : '';
    text(W - M - 90, y - 16, 'PEDIDO' + pageInfo, 7, true, [1, 1, 1]);
    text(W - M - 90, y - 28, ordId, 14, true, [1, 1, 1]);
    y -= 38;
  };
  drawHeader();

  // ── SUBTÍTULO / FECHA ────────────────────────────────────────
  const fecha = order.date ?? new Date().toISOString().slice(0, 10);
  text(M, y, 'COMPROBANTE DE PEDIDO', 9, true, [0.4, 0.4, 0.4]);
  text(W - M - 80, y, `Fecha: ${fecha}`, 8, false, [0.4, 0.4, 0.4]);
  y -= 6;
  line(M, y, W - M, y, 0.3, [0.8, 0.8, 0.8]);
  y -= 16;

  // ── ESTADO ────────────────────────────────────────────────────
  const status = order.status ?? 'Pendiente';
  const statusColors: Record<string, [number, number, number]> = {
    Pendiente: [0.99, 0.97, 0.86],
    Preparando: [1.0, 0.95, 0.88],
    Enviado: [0.89, 0.95, 1.0],
    Entregado: [0.91, 0.97, 0.91],
    Cancelado: [1.0, 0.93, 0.93],
  };
  const sc = statusColors[status] ?? [0.95, 0.95, 0.95];
  rect(M, y - 14, CW, 18, sc);
  text(M + 6, y - 10, 'Estado del pedido: ' + status.toUpperCase(), 9, true, [0.3, 0.3, 0.3]);
  y -= 28;

  // ── DATOS DEL CLIENTE ─────────────────────────────────────────
  text(M, y, 'DATOS DE ENTREGA', 8, true, ACCENT);
  y -= 4;
  line(M, y, W - M, y, 0.3, [0.8, 0.2, 0.2]);
  y -= 14;

  const col2 = M + CW / 2;
  const lh = 13;

  text(M, y, 'Cliente:', 8, true, [0.4, 0.4, 0.4]);
  text(M + 42, y, order.customer || '—', 8);
  y -= lh;

  text(M, y, 'Teléfono:', 8, true, [0.4, 0.4, 0.4]);
  text(M + 42, y, order.phone || '—', 8);

  text(col2, y + lh, 'Pago:', 8, true, [0.4, 0.4, 0.4]);
  text(col2 + 30, y + lh, paymentLabel, 8, false, [0.05, 0.5, 0.2]);

  text(col2, y, 'Zona envío:', 8, true, [0.4, 0.4, 0.4]);
  text(col2 + 55, y, order.shippingZone || '—', 8);
  y -= lh;

  const addrLines = wrapText(order.address || '—', 72);
  text(M, y, 'Dirección:', 8, true, [0.4, 0.4, 0.4]);
  text(M + 50, y, addrLines[0] ?? '', 8);
  if (addrLines[1]) {
    y -= 11;
    text(M + 50, y, addrLines[1], 8);
  }
  y -= lh;

  if (order.notes) {
    const notes = wrapText(order.notes, 72);
    text(M, y, 'Notas:', 8, true, [0.4, 0.4, 0.4]);
    text(M + 36, y, notes[0] ?? '', 8, false, [0.45, 0.45, 0.45]);
    y -= lh;
  }
  y -= 8;

  // ── TABLA DE PRODUCTOS ────────────────────────────────────────
  const colW = [CW * 0.42, CW * 0.13, CW * 0.15, CW * 0.15, CW * 0.15];
  const colX = [M];
  for (let i = 1; i < colW.length; i++) colX.push(colX[i - 1] + colW[i - 1]);
  const hdrH = 16;
  const drawTableHeader = () => {
    text(M, y, 'PRODUCTOS DEL PEDIDO', 8, true, ACCENT);
    y -= 4;
    line(M, y, W - M, y, 0.3, [0.8, 0.2, 0.2]);
    y -= 2;
    rect(M, y - hdrH + 2, CW, hdrH, [0.15, 0.15, 0.15]);
    const headers = ['PRODUCTO', 'TALLA', 'COLOR', 'CANT.', 'SUBTOTAL'];
    headers.forEach((hdr, i) => text(colX[i] + 4, y - 11, hdr, 7, true, [1, 1, 1]));
    y -= hdrH;
  };
  drawTableHeader();

  let rowNum = 0;
  for (const item of items) {
    if (y < 90) {
      // salta a nueva página para no cortar la tabla
      drawWatermark();
      drawFooter();
      flushPage();
      drawHeader();
      y -= 6;
      drawTableHeader();
    }
    rowNum++;
    const bg: [number, number, number] = rowNum % 2 === 0 ? [0.97, 0.97, 0.97] : [1, 1, 1];
    const rowH = 15;
    rect(M, y - rowH + 2, CW, rowH, bg);

    const name = truncate(item.name || '—', 38);
    const size = item.size || '—';
    const color = item.color || '—';
    const qty = Number(item.qty ?? item.quantity ?? 1);
    const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
    const lineSub = unitPrice * qty;

    text(colX[0] + 4, y - 10, name, 8);
    text(colX[1] + 4, y - 10, size, 8);
    text(colX[2] + 4, y - 10, color, 8);
    text(colX[3] + 4, y - 10, String(qty), 8);
    text(colX[4] + 4, y - 10, `$${lineSub.toFixed(2)}`, 8);
    y -= rowH;
  }

  // ── TOTALES ───────────────────────────────────────────────────
  if (y < 200) {
    drawWatermark();
    drawFooter();
    flushPage();
    drawHeader();
    y -= 10;
  }
  y -= 6;
  line(M, y, W - M, y, 0.3, [0.8, 0.8, 0.8]);
  y -= 14;

  const totX = W - M - 140;

  if (order.discountCode && (order.discountSaved ?? 0) > 0) {
    text(totX, y, `Descuento (${order.discountCode}):`, 8, false, [0.4, 0.4, 0.4]);
    text(W - M - 2, y, `-$${(order.discountSaved ?? 0).toFixed(2)}`, 8, false, [0.05, 0.5, 0.2]);
    y -= 13;
  }

  const shipCost = order.shippingCost ?? 0;
  text(totX, y, 'Costo de envío:', 8, false, [0.4, 0.4, 0.4]);
  if (shipCost > 0) {
    text(W - M - 2, y, `$${shipCost.toFixed(2)}`, 8);
  } else {
    text(W - M - 2, y, 'GRATIS', 8, true, [0.05, 0.5, 0.2]);
  }
  y -= 6;
  line(totX, y, W - M, y, 0.4, [0.6, 0.6, 0.6]);
  y -= 16;

  const total = order.total ?? 0;
  rect(totX - 4, y - 4, W - M - totX + 4, 20, [0.95, 0.88, 0.88]);
  text(totX, y + 8, 'TOTAL A PAGAR:', 10, true, [0.5, 0.0, 0.0]);
  text(W - M - 2, y + 8, `$${total.toFixed(2)}`, 12, true, ACCENT);
  y -= 28;

  // ── AVISO PAGO ────────────────────────────────────────────────
  if (y < 80) {
    drawWatermark();
    drawFooter();
    flushPage();
    drawHeader();
    y -= 10;
  }
  rect(M, y - 22, CW, 26, [0.99, 0.97, 0.88]);
  pageOps.push(`0.85 0.65 0.00 RG 0.3 w ${M} ${y - 22} ${CW} 26 re S`);
  text(M + 6, y - 6, `Pago: ${paymentLabel} al recibir tu pedido.`, 8, true, [0.5, 0.38, 0.0]);
  const shipMsg = system.shippingMessage ?? 'Entrega en 4-5 días hábiles según tu ubicación.';
  text(M + 6, y - 16, truncate(shipMsg, 90), 7, false, [0.5, 0.38, 0.0]);
  y -= 38;

  drawWatermark();
  drawFooter();
  flushPage();

  return new PdfBuilder().build(pages);
}
