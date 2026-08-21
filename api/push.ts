// ═══════════════════════════════════════════════════════════════
// FakeStyle | api/push.ts — Reescritura de api/push.php
//
// ADAPTACIÓN NECESARIA: el PHP original firmaba a mano el JWT VAPID
// con OpenSSL (sin librerías). Aquí se usa la librería estándar
// 'web-push', que implementa lo mismo (firma ES256 + cifrado
// aesgcm/aes128gcm) de forma probada. Las claves VAPID se
// regeneran la primera vez que se usa este endpoint en el nuevo
// entorno — las claves antiguas del PHP no son reutilizables 1:1
// porque el formato de la clave privada difiere (PEM vs. raw
// base64url). Esto no afecta a los usuarios finales: simplemente
// tendrán que volver a aceptar las notificaciones push una vez.
// ═══════════════════════════════════════════════════════════════
import type { IncomingMessage, ServerResponse } from 'http';
import webpush from 'web-push';
import { getDB } from '../lib/db';
import { readSession } from '../lib/session';
import { setCorsHeaders, sendJson, readJsonBody } from '../lib/cors';
import { stripTags } from '../lib/render';
import { ROLE_OWNER, DEFAULT_OWNER_EMAIL } from '../lib/constants';

const OWNER_EMAIL = process.env.OWNER_EMAIL ?? DEFAULT_OWNER_EMAIL;

async function getVapid(db: any): Promise<{ publicKey: string; privateKey: string } | null> {
  const { rows } = await db.query("SELECT config_value FROM fs_system WHERE config_key = 'push_vapid' LIMIT 1");
  if (rows[0]) {
    try {
      const v = JSON.parse(rows[0].config_value);
      if (v?.publicKey && v?.privateKey) return v;
    } catch {
      /* regenerar abajo */
    }
  }
  const generated = webpush.generateVAPIDKeys();
  const val = JSON.stringify({ ...generated, createdAt: new Date().toISOString() });
  await db.query(
    `INSERT INTO fs_system (config_key, config_value) VALUES ('push_vapid', $1)
     ON CONFLICT (config_key) DO UPDATE SET config_value = EXCLUDED.config_value`,
    [val]
  );
  return generated;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  setCorsHeaders(req, res);
  const db = getDB();
  const url = new URL(req.url ?? '', `http://${req.headers.host}`);
  const action = url.searchParams.get('action') ?? '';
  const session = await readSession(req);

  if (req.method === 'GET' && action === 'vapid-key') {
    const vapid = await getVapid(db);
    sendJson(res, 200, { success: true, publicKey: vapid?.publicKey ?? null });
    return;
  }

  if (req.method === 'GET' && action === 'stats') {
    if (session.role !== ROLE_OWNER) {
      sendJson(res, 403, { success: false, message: 'Acceso denegado.' });
      return;
    }
    const { rows } = await db.query('SELECT COUNT(*)::int AS c FROM fs_push_subscriptions');
    sendJson(res, 200, { success: true, subscribers: rows[0]?.c ?? 0 });
    return;
  }

  if (req.method === 'POST' && action === 'subscribe') {
    const input = await readJsonBody<{ endpoint?: string; keys?: { p256dh?: string; auth?: string } }>(req);
    const endpoint = (input.endpoint ?? '').trim();
    const p256dh = (input.keys?.p256dh ?? '').trim();
    const auth = (input.keys?.auth ?? '').trim();
    if (!endpoint) {
      sendJson(res, 400, { success: false, message: 'Endpoint requerido.' });
      return;
    }
    const { rows } = await db.query('SELECT id FROM fs_push_subscriptions WHERE endpoint = $1 LIMIT 1', [endpoint]);
    if (!rows[0]) {
      await db.query('INSERT INTO fs_push_subscriptions (endpoint, p256dh, auth) VALUES ($1,$2,$3)', [
        endpoint,
        p256dh,
        auth,
      ]);
    }
    sendJson(res, 200, { success: true });
    return;
  }

  if (req.method === 'POST' && action === 'unsubscribe') {
    const input = await readJsonBody<{ endpoint?: string }>(req);
    const endpoint = (input.endpoint ?? '').trim();
    if (endpoint) await db.query('DELETE FROM fs_push_subscriptions WHERE endpoint = $1', [endpoint]);
    sendJson(res, 200, { success: true });
    return;
  }

  if (req.method === 'POST' && action === 'notify') {
    if (session.role !== ROLE_OWNER) {
      sendJson(res, 403, { success: false, message: 'Acceso denegado.' });
      return;
    }
    const input = await readJsonBody<{ title?: string; body?: string; icon?: string; url?: string }>(req);
    const title = stripTags((input.title ?? 'FakeStyle').trim());
    const body = stripTags((input.body ?? '').trim());
    const icon = (input.icon ?? '/uploads/dev_brand.jpg').trim();
    const targetUrl = (input.url ?? '/').trim();
    const payload = JSON.stringify({ title, body, icon, url: targetUrl });

    const { rows: subs } = await db.query('SELECT endpoint, p256dh, auth FROM fs_push_subscriptions');
    const vapid = await getVapid(db);
    if (!vapid || !subs.length) {
      sendJson(res, 200, { success: false, message: 'Sin suscriptores o VAPID no configurado.' });
      return;
    }

    webpush.setVapidDetails(`mailto:${OWNER_EMAIL}`, vapid.publicKey, vapid.privateKey);

    let sent = 0;
    let failed = 0;
    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } } as any,
          payload
        );
        sent++;
      } catch {
        failed++;
        await db.query('DELETE FROM fs_push_subscriptions WHERE endpoint = $1', [sub.endpoint]);
      }
    }

    sendJson(res, 200, { success: true, sent, failed });
    return;
  }

  sendJson(res, 400, { success: false, message: 'Acción no reconocida.' });
}
