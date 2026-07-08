// ═══════════════════════════════════════════════════════════════
// FakeStyle | api/order.ts
// Reescritura 1:1 de api/order.php — checkout / creación de pedidos.
// Misma validación de stock, descuentos y cálculo de total EN EL
// SERVIDOR (nunca se confía en el total que manda el cliente).
// ═══════════════════════════════════════════════════════════════
import type { IncomingMessage, ServerResponse } from 'http';
import crypto from 'crypto';
import { getDB } from '../lib/db';
import { readSession, writeSession } from '../lib/session';
import { setCorsHeaders, sendJson, readJsonBody } from '../lib/cors';
import { stripTags } from '../lib/render';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  setCorsHeaders(req, res);
  const db = getDB();
  const url = new URL(req.url ?? '', `http://${req.headers.host}`);

  // ── CSRF token para el checkout público ────────────────────────
  if (req.method === 'GET' && url.searchParams.get('action') === 'csrf_token') {
    const session = await readSession(req);
    if (!session.csrf_order_token) {
      session.csrf_order_token = crypto.randomBytes(32).toString('hex');
      await writeSession(res, session);
    }
    sendJson(res, 200, { token: session.csrf_order_token });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { success: false, message: 'Método no permitido.' });
    return;
  }

  const session = await readSession(req);
  const ip =
    (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ??
    req.socket.remoteAddress ??
    'unknown';

  // ── Rate limiting por sesión (15 pedidos / hora / IP) ───────────
  const rateKey = crypto.createHash('md5').update(ip).digest('hex');
  const now = Date.now();
  const rateStore = session.rate_order ?? {};
  const rateList = (rateStore[rateKey] ?? []).filter((t) => now - t < 3600_000);
  if (rateList.length >= 15) {
    sendJson(res, 429, { success: false, message: 'Demasiados pedidos. Intenta más tarde.' });
    return;
  }

  // ── CSRF ─────────────────────────────────────────────────────
  const csrfHeader = (req.headers['x-csrf-token'] as string) ?? '';
  const csrfValid = !!csrfHeader && !!session.csrf_order_token && timingSafeEqual(session.csrf_order_token, csrfHeader);
  if (!csrfValid) {
    sendJson(res, 403, { success: false, message: 'Token de seguridad inválido. Recarga la página e intenta de nuevo.' });
    return;
  }

  const input = await readJsonBody<Record<string, any>>(req);

  const discountCode = stripTags((input.discountCode ?? '').toString().trim());
  let discountPct = Math.max(0, Math.min(100, parseInt(input.discountPct ?? 0, 10) || 0));
  const discountSaved = Math.max(0, Number(input.discountSaved ?? 0));
  const shippingCost = Math.max(0, Math.min(10.0, round2(Number(input.shippingCost ?? 0))));
  const shippingZone = stripTags((input.shippingZone ?? '').toString().trim());

  let itemsArray: Array<{ productId: number; name: string; size: string; color: string; qty: number; unitPrice: number }> | null = null;
  if (Array.isArray(input.itemsArray) && input.itemsArray.length) {
    itemsArray = input.itemsArray.map((item: any) => ({
      productId: parseInt(item.productId ?? 0, 10) || 0,
      name: stripTags((item.name ?? '').toString().trim()),
      size: stripTags((item.size ?? '').toString().trim()),
      color: stripTags((item.color ?? '').toString().trim()),
      qty: Math.max(1, parseInt(item.qty ?? 1, 10) || 1),
      unitPrice: round2(Number(item.unitPrice ?? 0)),
    }));
  }

  const secureId = parseInt(crypto.randomBytes(4).toString('hex').slice(0, 7), 16);
  const newOrder = {
    id: secureId,
    customer: stripTags((input.customer ?? '').toString().trim()),
    phone: stripTags((input.phone ?? '').toString().trim()),
    address: stripTags((input.address ?? '').toString().trim()),
    notes: stripTags((input.notes ?? '').toString().trim()),
    productId: parseInt(input.productId ?? 0, 10) || 0,
    items: stripTags((input.items ?? '').toString().trim()),
    itemsArray,
    size: stripTags((input.size ?? '').toString().trim()),
    color: stripTags((input.color ?? '').toString().trim()),
    quantity: Math.max(1, parseInt(input.quantity ?? 1, 10) || 1),
    date: new Date().toISOString().slice(0, 10),
    shippingCost,
    shippingZone: shippingZone || null,
    discountCode: discountCode || null,
    discountPct,
    discountSaved,
  };

  const hasItems = (itemsArray && itemsArray.length > 0) || newOrder.productId > 0;
  if (!newOrder.customer || !hasItems) {
    sendJson(res, 400, { success: false, message: 'Datos incompletos.' });
    return;
  }

  const client = await db.connect();
  try {
    await client.query('BEGIN');

    let serverSubtotal = 0;

    if (itemsArray && itemsArray.length >= 1) {
      for (const cartItem of itemsArray) {
        const { rows } = await client.query(
          'SELECT id, name, price, stock FROM fs_products WHERE id = $1 FOR UPDATE',
          [cartItem.productId]
        );
        const p = rows[0];
        if (!p) {
          await client.query('ROLLBACK');
          sendJson(res, 404, { success: false, message: `Producto no encontrado: ${cartItem.productId}` });
          return;
        }
        if (Number(p.stock) < cartItem.qty) {
          await client.query('ROLLBACK');
          sendJson(res, 409, { success: false, message: `Stock insuficiente para ${p.name}. Solo quedan ${p.stock} unidades.` });
          return;
        }
        await client.query('UPDATE fs_products SET stock = stock - $1 WHERE id = $2', [cartItem.qty, p.id]);
        serverSubtotal += round2(Number(p.price)) * cartItem.qty;
      }
    } else {
      const { rows } = await client.query(
        'SELECT id, name, price, stock FROM fs_products WHERE id = $1 FOR UPDATE',
        [newOrder.productId]
      );
      const p = rows[0];
      if (!p) {
        await client.query('ROLLBACK');
        sendJson(res, 404, { success: false, message: 'Producto no encontrado.' });
        return;
      }
      if (Number(p.stock) < newOrder.quantity) {
        await client.query('ROLLBACK');
        sendJson(res, 409, { success: false, message: `Stock insuficiente. Solo quedan ${p.stock} unidades.` });
        return;
      }
      await client.query('UPDATE fs_products SET stock = stock - $1 WHERE id = $2', [newOrder.quantity, p.id]);
      serverSubtotal = round2(Number(p.price)) * newOrder.quantity;
    }

    // ── Validar y decrementar código de descuento ─────────────────
    if (newOrder.discountCode) {
      const { rows } = await client.query(
        'SELECT * FROM fs_discount_codes WHERE UPPER(code) = UPPER($1) LIMIT 1',
        [newOrder.discountCode]
      );
      const dc = rows[0];
      if (
        dc &&
        dc.active &&
        (!dc.expires_at || new Date(dc.expires_at).getTime() >= Date.now()) &&
        (Number(dc.max_uses) === 0 || Number(dc.used_count) < Number(dc.max_uses))
      ) {
        await client.query('UPDATE fs_discount_codes SET used_count = used_count + 1 WHERE id = $1', [dc.id]);
        discountPct = Number(dc.percentage);
      }
    }

    const serverDiscountSaved = discountPct > 0 ? round2((serverSubtotal * discountPct) / 100) : 0;
    const serverTotal = round2(serverSubtotal - serverDiscountSaved + shippingCost);

    await client.query(
      `INSERT INTO fs_orders
        (id,customer,phone,address,notes,product_id,items,items_array,
         size,color,quantity,order_date,status,total,shipping_cost,shipping_zone,
         discount_code,discount_pct,discount_saved)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
      [
        newOrder.id,
        newOrder.customer,
        newOrder.phone,
        newOrder.address,
        newOrder.notes,
        newOrder.productId || null,
        newOrder.items,
        newOrder.itemsArray ? JSON.stringify(newOrder.itemsArray) : null,
        newOrder.size,
        newOrder.color,
        newOrder.quantity,
        newOrder.date,
        'Pendiente',
        serverTotal,
        shippingCost,
        newOrder.shippingZone,
        newOrder.discountCode,
        discountPct,
        serverDiscountSaved,
      ]
    );

    await client.query('COMMIT');

    rateList.push(now);
    rateStore[rateKey] = rateList;
    session.rate_order = rateStore;
    session.my_orders = [...(session.my_orders ?? []), newOrder.id];
    await writeSession(res, session);

    sendJson(res, 200, { success: true, message: 'Pedido registrado.', orderId: newOrder.id });
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('order.ts error:', e);
    sendJson(res, 500, { success: false, message: 'Error al procesar el pedido.' });
  } finally {
    client.release();
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
