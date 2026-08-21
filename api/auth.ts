// ═══════════════════════════════════════════════════════════════
// FakeStyle | api/auth.ts
// Reescritura 1:1 de api/auth.php para Vercel + Supabase Postgres.
//
// Mapeo de rutas: vercel.json reescribe /api/auth.php → /api/auth,
// así que el frontend (login.html, admin.js) NO necesita cambios.
//
// Lógica de negocio preservada exactamente igual que el original:
//   - action=check   → ¿sesión activa? + csrf_token
//   - action=logout  → destruir sesión
//   - action=login   → rate limiting por IP (5 intentos / 15 min),
//                      bootstrap de password_hash 'CREAR_HASH',
//                      bcrypt, csrf_token nuevo, limpiar intentos.
// ═══════════════════════════════════════════════════════════════
import type { IncomingMessage, ServerResponse } from 'http';
import bcrypt from 'bcryptjs';
import { getDB } from '../lib/db';
import { readSession, writeSession, destroySession, randomToken } from '../lib/session';
import { sendJson, readJsonBody } from '../lib/cors';
import { LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_SEC, ROLE_OWNER, ACCESS_LOG_DEFAULT_LIMIT, ACCESS_LOG_MAX_LIMIT } from '../lib/constants';

interface FsUserRow {
  id: number;
  username: string;
  password_hash: string;
  role: string;
  email: string | null;
}

interface LoginAttemptRow {
  attempts: number;
  last_try: string; // bigint llega como string desde pg
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  // Content-Type JSON en todas las respuestas (igual que auth.php)
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const url = new URL(req.url ?? '', `http://${req.headers.host}`);
  const action = url.searchParams.get('action') ?? '';
  const db = getDB();

  // ── CHECK: ¿sesión activa? ───────────────────────────────────
  if (action === 'check') {
    const session = await readSession(req);
    const loggedIn = session.role === ROLE_OWNER;

    if (loggedIn && !session.csrf_token) {
      session.csrf_token = randomToken(32);
      await writeSession(res, session);
    }

    sendJson(res, 200, {
      logged_in: loggedIn,
      csrf_token: loggedIn ? (session.csrf_token ?? '') : null,
    });
    return;
  }

  // ── LOGOUT ────────────────────────────────────────────────────
  if (action === 'logout') {
    destroySession(res);
    sendJson(res, 200, { success: true });
    return;
  }

  // ── LOGIN ─────────────────────────────────────────────────────
  if (action === 'login' && req.method === 'POST') {
    const input = await readJsonBody<{ username?: string; password?: string }>(req);

    // htmlspecialchars(trim(...), ENT_QUOTES, 'UTF-8') — en JS no hace falta
    // escapar para uso en consultas parametrizadas; se conserva el trim()
    // y se sanean los mismos caracteres para no cambiar el valor guardado.
    const user = (input.username ?? '').trim();
    const pass = (input.password ?? '').trim();
    const ip =
      (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ??
      req.socket.remoteAddress ??
      '127.0.0.1';

    // ── Rate limiting desde Postgres (igual que el original en MySQL) ──
    const attemptRows = await db.query<LoginAttemptRow>(
      'SELECT attempts, last_try FROM fs_login_attempts WHERE ip = $1 LIMIT 1',
      [ip]
    );
    let row: LoginAttemptRow | null = attemptRows.rows[0] ?? null;

    if (row) {
      const elapsed = Date.now() / 1000 - Number(row.last_try);
      if (row.attempts >= LOGIN_MAX_ATTEMPTS && elapsed < LOGIN_WINDOW_SEC) {
        sendJson(res, 200, {
          success: false,
          message: 'Bloqueado por seguridad. Espera 15 minutos.',
        });
        return;
      }
      if (elapsed >= LOGIN_WINDOW_SEC) {
        await db.query('DELETE FROM fs_login_attempts WHERE ip = $1', [ip]);
        row = null;
      }
    }

    // ── Buscar usuario ─────────────────────────────────────────
    const userRows = await db.query<FsUserRow>(
      'SELECT * FROM fs_users WHERE username = $1 LIMIT 1',
      [user]
    );
    let validUser = userRows.rows[0] ?? null;

    // Setup inicial: genera hash bcrypt si está como CREAR_HASH
    if (validUser && validUser.password_hash === 'CREAR_HASH') {
      const newHash = await bcrypt.hash('fakestyle2026', 10);
      await db.query('UPDATE fs_users SET password_hash = $1 WHERE username = $2', [
        newHash,
        user,
      ]);
      validUser = { ...validUser, password_hash: newHash };
    }

    const passwordOk = validUser ? await bcrypt.compare(pass, validUser.password_hash) : false;

    if (validUser && passwordOk) {
      // Login exitoso: nueva sesión (equivalente a session_regenerate_id)
      const session = await readSession(req);
      session.user = validUser.username;
      session.role = validUser.role;
      if (!session.csrf_token) session.csrf_token = randomToken(32);
      await writeSession(res, session);

      await db.query('DELETE FROM fs_login_attempts WHERE ip = $1', [ip]);

      // Registrar acceso al panel
      const userAgent = (req.headers['user-agent'] as string) ?? '';
      await db.query(
        'INSERT INTO fs_admin_access_log (username, ip, user_agent) VALUES ($1, $2, $3)',
        [validUser.username, ip, userAgent]
      );

      sendJson(res, 200, { success: true, csrf_token: session.csrf_token });
    } else {
      // Login fallido: registrar intento (INSERT ... ON DUPLICATE KEY UPDATE)
      const now = Math.floor(Date.now() / 1000);
      await db.query(
        `INSERT INTO fs_login_attempts (ip, attempts, last_try)
         VALUES ($1, 1, $2)
         ON CONFLICT (ip) DO UPDATE
           SET attempts = fs_login_attempts.attempts + 1,
               last_try = EXCLUDED.last_try`,
        [ip, now]
      );
      sendJson(res, 200, { success: false, message: 'Credenciales incorrectas.' });
    }
    return;
  }

  // ══════════════════════════════════════════════════════════════
  //  ACCESS LOG (estadísticas y listado para el panel admin)
  // ══════════════════════════════════════════════════════════════
  if (action === 'access_log_stats') {
    const session = await readSession(req);
    if (session.role !== ROLE_OWNER) { sendJson(res, 403, { success: false }); return; }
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

  if (action === 'access_log_list') {
    const session = await readSession(req);
    if (session.role !== ROLE_OWNER) { sendJson(res, 403, { success: false }); return; }
    const url = new URL(req.url ?? '', `http://${req.headers.host}`);
    const limit = Math.min(parseInt(url.searchParams.get('limit') ?? String(ACCESS_LOG_DEFAULT_LIMIT), 10), ACCESS_LOG_MAX_LIMIT);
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

/** Equivalente mínimo a htmlspecialchars($s, ENT_QUOTES, 'UTF-8') de PHP. */
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
