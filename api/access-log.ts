import type { IncomingMessage, ServerResponse } from 'http';
import { getDB } from '../lib/db';
import { readSession } from '../lib/session';
import { setCorsHeaders, sendJson } from '../lib/cors';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  setCorsHeaders(req, res);
  const session = await readSession(req);
  if (session.role !== 'propietario') {
    sendJson(res, 403, { success: false, message: 'Acceso denegado.' });
    return;
  }

  const url = new URL(req.url ?? '', `http://${req.headers.host}`);
  const action = url.searchParams.get('action') ?? '';

  if (action === 'stats') {
    const db = getDB();
    const { rows: countRow } = await db.query('SELECT COUNT(*)::int AS c FROM fs_admin_access_log');
    const { rows: lastRow } = await db.query(
      "SELECT username, ip, logged_at FROM fs_admin_access_log ORDER BY logged_at DESC LIMIT 1"
    );
    sendJson(res, 200, {
      success: true,
      totalAccesses: countRow[0]?.c ?? 0,
      lastAccess: lastRow[0] ?? null,
    });
    return;
  }

  if (action === 'list') {
    const limit = Math.min(parseInt(url.searchParams.get('limit') ?? '50', 10), 200);
    const offset = Math.max(parseInt(url.searchParams.get('offset') ?? '0', 10), 0);
    const db = getDB();
    const { rows: countRow } = await db.query('SELECT COUNT(*)::int AS c FROM fs_admin_access_log');
    const { rows } = await db.query(
      'SELECT id, username, ip, user_agent, logged_at FROM fs_admin_access_log ORDER BY logged_at DESC LIMIT $1 OFFSET $2',
      [limit, offset]
    );
    sendJson(res, 200, {
      success: true,
      total: countRow[0]?.c ?? 0,
      rows,
      limit,
      offset,
    });
    return;
  }

  sendJson(res, 400, { success: false, message: 'Acción no reconocida.' });
}
