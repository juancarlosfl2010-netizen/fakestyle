// ═══════════════════════════════════════════════════════════════
// FakeStyle | api/database.ts
// Reescritura 1:1 de api/database.php — endpoint principal de
// lectura/escritura de todo el estado de la tienda.
// ═══════════════════════════════════════════════════════════════
import type { IncomingMessage, ServerResponse } from 'http';
import { getDB } from '../lib/db';
import { getSystemConfig, saveSystemConfig } from '../lib/system';
import { readSession } from '../lib/session';
import { setCorsHeaders, sendJson, readJsonBody } from '../lib/cors';
import { safeJson } from '../lib/render';
import { timingSafeEqual } from '../lib/security';
import { ROLE_OWNER } from '../lib/constants';

function mapOrder(row: any) {
  return {
    id: Number(row.id),
    customer: row.customer,
    phone: row.phone,
    address: row.address,
    notes: row.notes,
    productId: row.product_id ? Number(row.product_id) : null,
    items: row.items,
    itemsArray: safeJson(row.items_array, null),
    size: row.size,
    color: row.color,
    quantity: Number(row.quantity),
    date: row.order_date,
    status: row.status,
    total: Number(row.total),
    shippingCost: Number(row.shipping_cost),
    shippingZone: row.shipping_zone,
    discountCode: row.discount_code,
    discountPct: Number(row.discount_pct),
    discountSaved: Number(row.discount_saved),
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  setCorsHeaders(req, res);
  const session = await readSession(req);
  const isAdmin = session.role === ROLE_OWNER;
  const db = getDB();

  // ══════════════════════════ GET ══════════════════════════════
  if (req.method === 'GET') {
    try {
      const system = await getSystemConfig(db);

      const { rows: productRows } = await db.query('SELECT * FROM fs_products ORDER BY created_at DESC, id DESC');
      const products = productRows.map((row) => ({
        ...row,
        id: Number(row.id),
        sizes: safeJson(row.sizes, []),
        colors: safeJson(row.colors, []),
        isLimited: !!row.is_limited,
        startDate: row.start_date,
        endDate: row.end_date,
        specNotas: row.spec_notas,
        createdAt: Number(row.created_at),
        is_limited: undefined,
        start_date: undefined,
        end_date: undefined,
        spec_notas: undefined,
        created_at: undefined,
      }));

      const { rows: categories } = await db.query('SELECT id, name, status FROM fs_categories ORDER BY id');
      const categoriesData = categories.map((row: any) => ({
        id: row.id,
        name: row.name,
        status: row.status,
      }));

      const { rows: sliderRows } = await db.query('SELECT * FROM fs_sliders ORDER BY sort_order');
      const sliders = sliderRows.map((row) => {
        const styleObj = safeJson(row.style, {} as any);
        return {
          tag: row.tag,
          title: row.title,
          desc: row.descr,
          img: row.img,
          style: styleObj,
          showTag: styleObj.showTag ?? true,
          showTitle: styleObj.showTitle ?? true,
          showDesc: styleObj.showDesc ?? true,
          showCta: styleObj.showCta ?? true,
        };
      });

      let discountCodes: any[] = [];
      if (isAdmin) {
        const { rows } = await db.query('SELECT * FROM fs_discount_codes ORDER BY id');
        discountCodes = rows.map((row) => ({
          code: row.code,
          campaign: row.campaign,
          expiresAt: row.expires_at,
          maxUses: Number(row.max_uses),
          usedCount: Number(row.used_count),
          active: !!row.active,
          percentage: Number(row.percentage),
        }));
      } else {
        const { rows } = await db.query(
          'SELECT code, percentage, active, expires_at, max_uses, used_count FROM fs_discount_codes WHERE active = TRUE ORDER BY id'
        );
        discountCodes = rows.map((row) => ({
          code: row.code,
          percentage: Number(row.percentage),
          active: true,
          expiresAt: row.expires_at,
          maxUses: Number(row.max_uses),
          usedCount: Number(row.used_count),
        }));
      }

      const { rows: seasonRows } = await db.query('SELECT name, data FROM fs_seasons ORDER BY id');
      const seasons = seasonRows.map((row) => safeJson(row.data, { name: row.name }));

      let backups: any[] = [];
      if (isAdmin) {
        const { rows } = await db.query('SELECT filename, created_at FROM fs_backups ORDER BY id DESC');
        backups = rows.map((row) => ({
          date: formatBackupDate(row.created_at),
          filename: row.filename,
        }));
      }

      const { rows: pushRows } = await db.query(
        "SELECT config_value FROM fs_system WHERE config_key = 'push_vapid' LIMIT 1"
      );
      const vapid = pushRows[0] ? safeJson(pushRows[0].config_value, {}) : {};
      const { rows: countRows } = await db.query('SELECT COUNT(*)::int AS c FROM fs_push_subscriptions');
      const pushSubs = countRows[0]?.c ?? 0;

      let data: Record<string, any> = {
        system,
        products,
        categories: categoriesData,
        sliders,
        seasons,
        discountCodes,
        push: { vapid, subscriptions: [], sentHistory: [], _count: pushSubs },
      };

      if (isAdmin) {
        const { rows: orderRows } = await db.query('SELECT * FROM fs_orders ORDER BY order_date DESC, id DESC');
        data.backups = backups;
        data.orders = orderRows.map(mapOrder);
        const { rows: users } = await db.query('SELECT username, email, role FROM fs_users ORDER BY username');
        data.users = users;
      } else {
        const url = new URL(req.url ?? '', `http://${req.headers.host}`);
        const fieldsParam = (url.searchParams.get('fields') ?? '').trim();
        const publicAllowed = ['system', 'products', 'categories', 'sliders', 'seasons', 'discountCodes'];
        if (fieldsParam !== '') {
          const requested = fieldsParam
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          const filtered: Record<string, any> = {};
          for (const key of requested) {
            if (publicAllowed.includes(key) && key in data) filtered[key] = data[key];
          }
          if (requested.includes('orders')) {
            const { rows } = await db.query(
              'SELECT id, items, items_array, size, color, quantity, order_date, status, total FROM fs_orders ORDER BY order_date DESC, id DESC'
            );
            filtered.orders = rows.map((row) => {
              let itemsArray = safeJson(row.items_array, null);
              // Por robustez: items_array a veces viene doble-codificado
              if (typeof itemsArray === 'string') {
                try { itemsArray = JSON.parse(itemsArray); } catch { itemsArray = null; }
              }
              return {
                id: Number(row.id),
                items: row.items,
                itemsArray,
                size: row.size,
                color: row.color,
                quantity: Number(row.quantity),
                date: row.order_date,
                status: row.status,
                total: Number(row.total),
              };
            });
          }
          data = filtered;
        }
      }

      sendJson(res, 200, { success: true, data });
    } catch (e: any) {
      console.error('database.ts GET error:', e);
      sendJson(res, 500, { success: false, message: 'Error interno del servidor al consultar la base de datos.' });
    }
    return;
  }

  // ══════════════════════════ POST ═════════════════════════════
  if (req.method === 'POST') {
    if (!isAdmin) {
      sendJson(res, 403, { success: false, message: 'Acceso denegado.' });
      return;
    }

    const csrfHeader = (req.headers['x-csrf-token'] as string) ?? '';
    if (!csrfHeader || !session.csrf_token || !timingSafeEqual(session.csrf_token, csrfHeader)) {
      sendJson(res, 403, { success: false, message: 'Token de seguridad inválido.' });
      return;
    }

    const newData = await readJsonBody<Record<string, any>>(req);
    if (!newData || typeof newData !== 'object') {
      sendJson(res, 400, { success: false, message: 'JSON inválido.' });
      return;
    }

    const client = await db.connect();
    try {
      await client.query('BEGIN');

      if (newData.system) {
        const val = JSON.stringify(newData.system);
        await client.query(
          `INSERT INTO fs_system (config_key, config_value) VALUES ('main', $1)
           ON CONFLICT (config_key) DO UPDATE SET config_value = EXCLUDED.config_value`,
          [val]
        );
      }

      if (Array.isArray(newData.categories)) {
        await client.query('DELETE FROM fs_categories');
        for (const cat of newData.categories) {
          await client.query('INSERT INTO fs_categories (name, status) VALUES ($1, $2)', [
            cat.name ?? '',
            cat.status ?? 'Activa',
          ]);
        }
      }

      if (Array.isArray(newData.products)) {
        const { rows: existing } = await client.query('SELECT id FROM fs_products');
        const existingIds = existing.map((r) => String(r.id));
        const newIds = newData.products.map((p: any) => String(p.id));
        const toDelete = existingIds.filter((id) => !newIds.includes(id));
        if (toDelete.length) {
          await client.query('DELETE FROM fs_products WHERE id = ANY($1::bigint[])', [toDelete]);
        }
        for (const p of newData.products) {
          await client.query(
            `INSERT INTO fs_products
              (id,name,category,price,stock,is_limited,start_date,end_date,status,
               description,img,sizes,colors,material,gramaje,acabado,origen,cuidado,spec_notas,created_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
             ON CONFLICT (id) DO UPDATE SET
               name=EXCLUDED.name, category=EXCLUDED.category, price=EXCLUDED.price,
               stock=EXCLUDED.stock, is_limited=EXCLUDED.is_limited, start_date=EXCLUDED.start_date,
               end_date=EXCLUDED.end_date, status=EXCLUDED.status, description=EXCLUDED.description,
               img=EXCLUDED.img, sizes=EXCLUDED.sizes, colors=EXCLUDED.colors, material=EXCLUDED.material,
               gramaje=EXCLUDED.gramaje, acabado=EXCLUDED.acabado, origen=EXCLUDED.origen,
               cuidado=EXCLUDED.cuidado, spec_notas=EXCLUDED.spec_notas`,
            [
              p.id,
              p.name ?? '',
              p.category ?? '',
              p.price ?? 0,
              p.stock ?? 0,
              !!p.isLimited,
              p.startDate ?? null,
              p.endDate ?? null,
              p.status ?? 'Activo',
              p.description ?? null,
              p.img ?? null,
              JSON.stringify(p.sizes ?? []),
              JSON.stringify(p.colors ?? []),
              p.material ?? null,
              p.gramaje ?? null,
              p.acabado ?? null,
              p.origen ?? null,
              p.cuidado ?? null,
              p.specNotas ?? null,
              p.createdAt ?? p.id,
            ]
          );
        }
      }

      if (Array.isArray(newData.sliders)) {
        await client.query('DELETE FROM fs_sliders');
        for (let i = 0; i < newData.sliders.length; i++) {
          const sl = newData.sliders[i];
          const styleObj = { ...(sl.style ?? {}) };
          if (sl.showTag !== undefined) styleObj.showTag = sl.showTag;
          if (sl.showTitle !== undefined) styleObj.showTitle = sl.showTitle;
          if (sl.showDesc !== undefined) styleObj.showDesc = sl.showDesc;
          if (sl.showCta !== undefined) styleObj.showCta = sl.showCta;
          await client.query(
            'INSERT INTO fs_sliders (tag,title,descr,img,style,sort_order) VALUES ($1,$2,$3,$4,$5,$6)',
            [sl.tag ?? null, sl.title ?? null, sl.desc ?? null, sl.img ?? null, JSON.stringify(styleObj), i]
          );
        }
      }

      if (Array.isArray(newData.discountCodes)) {
        await client.query('DELETE FROM fs_discount_codes');
        for (const dc of newData.discountCodes) {
          await client.query(
            `INSERT INTO fs_discount_codes (code,percentage,expires_at,max_uses,used_count,campaign,active)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [dc.code ?? '', dc.percentage ?? 0, dc.expiresAt ?? null, dc.maxUses ?? 0, dc.usedCount ?? 0, dc.campaign ?? null, !!dc.active]
          );
        }
      }

      if (Array.isArray(newData.orders)) {
        for (const o of newData.orders) {
          if (o.id && o.status) {
            await client.query('UPDATE fs_orders SET status = $1 WHERE id = $2', [o.status, o.id]);
          }
        }
      }

      if (Array.isArray(newData.seasons)) {
        await client.query('DELETE FROM fs_seasons');
        for (const s of newData.seasons) {
          await client.query('INSERT INTO fs_seasons (name, data) VALUES ($1, $2)', [
            s.name ?? 'Season',
            JSON.stringify(s),
          ]);
        }
      }

      await client.query('COMMIT');
      sendJson(res, 200, { success: true, message: 'Base de datos actualizada.' });
    } catch (e: any) {
      await client.query('ROLLBACK');
      console.error('database.ts POST error:', e);
      sendJson(res, 500, { success: false, message: 'Error interno del servidor al intentar guardar los cambios.' });
    } finally {
      client.release();
    }
    return;
  }

  sendJson(res, 405, { success: false, message: 'Método no permitido.' });
}

function formatBackupDate(d: string | Date): string {
  const dt = new Date(d);
  return dt.toLocaleString('en-US', {
    month: 'numeric',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}


