// ═══════════════════════════════════════════════════════════════
// FakeStyle | api/order_pdf.ts — Reescritura de api/order_pdf.php
// Usa siempre el motor puro (lib/fakepdf.ts), que era además el
// fallback garantizado del original en cualquier hosting sin
// Dompdf/Composer instalado.
// ═══════════════════════════════════════════════════════════════
import type { IncomingMessage, ServerResponse } from 'http';
import { getDB } from '../lib/db';
import { readSession } from '../lib/session';
import { safeJson } from '../lib/render';
import { getSystemConfig } from '../lib/system';
import { buildOrderPdf, type PdfItem } from '../lib/fakepdf';
import { ROLE_OWNER } from '../lib/constants';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '', `http://${req.headers.host}`);
  const orderId = parseInt(url.searchParams.get('id') ?? '0', 10) || 0;
  const viewMode = !!url.searchParams.get('view');

  if (orderId <= 0) {
    res.statusCode = 400;
    res.end('Parámetro id inválido.');
    return;
  }

  const session = await readSession(req);
  const isAdmin = session.role === ROLE_OWNER;
  const isMyOrder = (session.my_orders ?? []).includes(orderId);
  if (!isAdmin && !isMyOrder) {
    res.statusCode = 403;
    res.end('Acceso no autorizado a este comprobante.');
    return;
  }

  const db = getDB();
  let row: any;
  try {
    const { rows } = await db.query('SELECT * FROM fs_orders WHERE id = $1 LIMIT 1', [orderId]);
    row = rows[0];
  } catch (e) {
    console.error('[order_pdf] DB error:', e);
    res.statusCode = 500;
    res.end('Error al acceder a la base de datos.');
    return;
  }

  if (!row) {
    res.statusCode = 404;
    res.end(`Pedido #${orderId} no encontrado.`);
    return;
  }

  const order = {
    id: Number(row.id),
    date: row.order_date,
    status: row.status,
    customer: row.customer,
    phone: row.phone,
    address: row.address,
    notes: row.notes,
    shippingZone: row.shipping_zone,
    discountCode: row.discount_code,
    discountSaved: Number(row.discount_saved ?? 0),
    shippingCost: Number(row.shipping_cost ?? 0),
    total: Number(row.total ?? 0),
    paymentMethod: row.payment_method || 'Contra entrega',
  };

  let itemsArray = safeJson<any[] | null>(row.items_array, null);
  // Por robustez: a veces items_array viene doble-codificado (string JSON dentro de string)
  if (typeof itemsArray === 'string') {
    try { itemsArray = JSON.parse(itemsArray); } catch { itemsArray = null; }
  }
  let items: PdfItem[];
  if (Array.isArray(itemsArray) && itemsArray.length) {
    items = itemsArray.map((it: any) => ({
      ...it,
      unitPrice: Number(it.unitPrice ?? it.price ?? 0),
      qty: Number(it.qty ?? it.quantity ?? 1),
    }));
  } else {
    items = [
      {
        name: row.items || '—',
        size: row.size || '—',
        color: row.color || '—',
        qty: 1,
        unitPrice: Number(row.total ?? 0),
      },
    ];
  }

  const system = await getSystemConfig(db);
  const filename = `pedido_${orderId}_fakestyle.pdf`;

  try {
    const pdf = buildOrderPdf(order, items, system);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${viewMode ? 'inline' : 'attachment'}; filename="${filename}"`);
    res.setHeader('Content-Length', pdf.length);
    if (!viewMode) res.setHeader('Cache-Control', 'no-cache');
    res.end(pdf);
  } catch (e) {
    console.error('[order_pdf] build error:', e);
    res.statusCode = 500;
    res.end('Error al generar el PDF.');
  }
}
