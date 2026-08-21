// ═══════════════════════════════════════════════════════════════
// FakeStyle | api/analytics.ts — Reescritura 1:1 de api/analytics.php
// ═══════════════════════════════════════════════════════════════
import type { IncomingMessage, ServerResponse } from 'http';
import { getDB } from '../lib/db';
import { readSession, writeSession } from '../lib/session';
import { setCorsHeaders, sendJson, readJsonBody } from '../lib/cors';
import { ROLE_OWNER, ANALYTICS_CLEANUP_DAYS } from '../lib/constants';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  setCorsHeaders(req, res);
  const db = getDB();
  const url = new URL(req.url ?? '', `http://${req.headers.host}`);
  const action = url.searchParams.get('action') ?? '';

  if (req.method === 'GET') {
    if (action === 'stats') {
      const session = await readSession(req);
      if (session.role !== ROLE_OWNER) {
        sendJson(res, 403, { success: false, message: 'Acceso denegado' });
        return;
      }
      const { rows } = await db.query('SELECT product_id, event_type, event_date, count FROM fs_analytics');
      const analytics: any = { views: {}, clicks: {}, daily: {}, pageViews: 0 };
      for (const row of rows) {
        const pid = String(row.product_id);
        const date = row.event_date;
        const cnt = Number(row.count);
        if (row.event_type === 'view') {
          analytics.views[pid] = (analytics.views[pid] ?? 0) + cnt;
          analytics.daily[date] = analytics.daily[date] ?? {};
          analytics.daily[date].views = analytics.daily[date].views ?? {};
          analytics.daily[date].views[pid] = cnt;
        } else if (row.event_type === 'click') {
          analytics.clicks[pid] = (analytics.clicks[pid] ?? 0) + cnt;
          analytics.daily[date] = analytics.daily[date] ?? {};
          analytics.daily[date].clicks = analytics.daily[date].clicks ?? {};
          analytics.daily[date].clicks[pid] = cnt;
        } else if (row.event_type === 'pageview') {
          analytics.pageViews += cnt;
        }
      }
      sendJson(res, 200, { success: true, analytics });
      return;
    }

    if (action === 'top') {
      const { rows } = await db.query(
        `SELECT product_id, SUM(count) AS total FROM fs_analytics WHERE event_type = 'view'
         GROUP BY product_id ORDER BY total DESC LIMIT 10`
      );
      const top: Record<string, number> = {};
      for (const r of rows) top[String(r.product_id)] = Number(r.total);
      sendJson(res, 200, { success: true, top });
      return;
    }

    if (action === 'perfStats') {
      const session = await readSession(req);
      if (session.role !== ROLE_OWNER) {
        sendJson(res, 403, { success: false, message: 'Acceso denegado' });
        return;
      }
      const { rows: avg } = await db.query(
        `SELECT
           AVG(load_time_ms)::int AS avg_load,
           AVG(dom_time_ms)::int AS avg_dom,
           AVG(first_paint_ms)::int AS avg_paint,
           AVG(ttfb_ms)::int AS avg_ttfb,
           COUNT(*)::int AS total_samples
         FROM fs_performance_metrics
         WHERE reported_at > CURRENT_TIMESTAMP - INTERVAL '7 days'`
      );
      const { rows: recent } = await db.query(
        `SELECT page_url, load_time_ms, dom_time_ms, first_paint_ms, ttfb_ms, reported_at
         FROM fs_performance_metrics
         ORDER BY reported_at DESC LIMIT 30`
      );
      sendJson(res, 200, { success: true, averages: avg[0] ?? {}, recent });
      return;
    }

    sendJson(res, 200, { success: false, message: 'Acción inválida' });
    return;
  }

  if (req.method === 'POST') {
    const input = await readJsonBody<{ productId?: number }>(req);
    const productId = parseInt(String(input.productId ?? 0), 10) || 0;
    const today = new Date().toISOString().slice(0, 10);

    const session = await readSession(req);
    const sessionKey = `analytics_${action}_${productId}`;
    const last = (session as any)[sessionKey] as number | undefined;
    if (last && Date.now() - last < 600_000) {
      sendJson(res, 200, { success: true, skipped: true });
      return;
    }
    (session as any)[sessionKey] = Date.now();
    await writeSession(res, session);

    const validActions = ['view', 'click', 'pageview'];
    if (validActions.includes(action)) {
      const pid = action === 'pageview' ? 0 : productId;
      const valid = action === 'pageview' ? true : productId > 0;
      if (valid) {
        await db.query(
          `INSERT INTO fs_analytics (product_id, event_type, event_date, count)
           VALUES ($1, $2, $3, 1)
           ON CONFLICT (product_id, event_type, event_date) DO UPDATE SET count = fs_analytics.count + 1`,
          [pid, action, today]
        );
      }
    }

    // Limpiar analytics con más de 90 días
    await db.query(`DELETE FROM fs_analytics WHERE event_date < CURRENT_DATE - INTERVAL '${ANALYTICS_CLEANUP_DAYS} days'`);

    sendJson(res, 200, { success: true });
    return;
  }

  // ── POST action=perf — guardar métricas de rendimiento ─────────
  if (req.method === 'POST' && action === 'perf') {
    const input = await readJsonBody<{
      loadTime?: number;
      domTime?: number;
      firstPaint?: number;
      ttfb?: number;
      pageUrl?: string;
    }>(req);
    await db.query(
      `INSERT INTO fs_performance_metrics (page_url, load_time_ms, dom_time_ms, first_paint_ms, ttfb_ms)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        input.pageUrl ?? '',
        Math.round(input.loadTime ?? 0),
        Math.round(input.domTime ?? 0),
        Math.round(input.firstPaint ?? 0),
        Math.round(input.ttfb ?? 0),
      ]
    );
    sendJson(res, 200, { success: true });
    return;
  }

  sendJson(res, 405, { success: false, message: 'Método no permitido' });
}
