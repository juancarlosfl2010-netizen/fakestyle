// ═══════════════════════════════════════════════════════════════
// FakeStyle | api/recovery.ts
// Reescritura 1:1 de api/recovery.php — recuperación de contraseña.
// ═══════════════════════════════════════════════════════════════
import type { IncomingMessage, ServerResponse } from 'http';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { getDB } from '../lib/db';
import { setCorsHeaders, sendJson, readJsonBody } from '../lib/cors';
import { sendRecoveryEmail } from '../lib/email';
import { timingSafeEqual } from '../lib/security';
import { RECOVERY_MAX_PER_30MIN, RECOVERY_WINDOW_SEC, RECOVERY_MAX_ACTIVE_TOKENS, RECOVERY_TOKEN_TTL, PASSWORD_MIN_LENGTH, DEFAULT_OWNER_EMAIL } from '../lib/constants';

const OWNER_EMAIL = process.env.OWNER_EMAIL ?? DEFAULT_OWNER_EMAIL;

function isValidEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  setCorsHeaders(req, res);
  const db = getDB();
  
  try {
    const url = new URL(req.url ?? '', `http://${req.headers.host}`);
    const action = url.searchParams.get('action') ?? '';

    // ── REQUEST: generar token ─────────────────────────────────────
    if (action === 'request' && req.method === 'POST') {
      const input = await readJsonBody<{ username?: string }>(req);
      const user = (input.username ?? '').trim();
      if (!user) {
        sendJson(res, 200, { success: false, message: 'Usuario requerido.' });
        return;
      }

      // Rate limit por IP: max 5 solicitudes por 30 minutos
      const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ?? req.socket.remoteAddress ?? 'unknown';
      const now = Math.floor(Date.now() / 1000);
      const thirtyMinAgo = now - RECOVERY_WINDOW_SEC;

      const { rows: ipCountRows } = await db.query(
        'SELECT COUNT(*)::int AS c FROM fs_recovery_tokens WHERE ip = $1 AND expires > $2',
        [ip, thirtyMinAgo]
      );
      if ((ipCountRows[0]?.c ?? 0) >= RECOVERY_MAX_PER_30MIN) {
        sendJson(res, 429, { success: false, message: 'Demasiadas solicitudes de recuperación de contraseña desde esta IP. Intenta de nuevo en 30 minutos.' });
        return;
      }

      const { rows } = await db.query('SELECT username, email FROM fs_users WHERE username = $1 LIMIT 1', [user]);
      const userFound = rows[0];

      const genericOk = { success: true, message: 'Si el usuario existe, el token fue enviado al correo registrado.' };
      if (!userFound) {
        sendJson(res, 200, genericOk);
        return;
      }

      const { rows: activeRows } = await db.query(
        'SELECT COUNT(*)::int AS c FROM fs_recovery_tokens WHERE username = $1 AND expires > $2',
        [user, now]
      );
      if ((activeRows[0]?.c ?? 0) >= RECOVERY_MAX_ACTIVE_TOKENS) {
        sendJson(res, 200, genericOk);
        return;
      }

      await db.query('DELETE FROM fs_recovery_tokens WHERE username = $1 AND expires <= $2', [user, now]);

      const token = crypto.randomBytes(16).toString('hex');
      await db.query('INSERT INTO fs_recovery_tokens (username, token, expires, ip) VALUES ($1,$2,$3,$4)', [
        user,
        token,
        now + RECOVERY_TOKEN_TTL,
        ip,
      ]);

      let userEmail = userFound.email ?? OWNER_EMAIL;
      if (!userEmail || !isValidEmail(userEmail)) userEmail = OWNER_EMAIL;

      const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0] ?? 'https';
      const siteUrl = `${proto}://${req.headers.host ?? 'localhost'}`;

      const emailSent = await sendRecoveryEmail(userEmail, user, token, siteUrl);
      console.log(`[FakeStyle Recovery] Token para '${user}', email '${userEmail}', sent=${emailSent ? 'yes' : 'no'}`);

      sendJson(res, 200, genericOk);
      return;
    }

    // ── RESET: cambiar contraseña con token ─────────────────────────
    if (action === 'reset' && req.method === 'POST') {
      const input = await readJsonBody<{ token?: string; new_password?: string }>(req);
      const token = (input.token ?? '').trim();
      const newPass = (input.new_password ?? '').trim();

      if (!token || newPass.length < PASSWORD_MIN_LENGTH) {
        sendJson(res, 200, { success: false, message: 'Token y contraseña (mín. 8 chars) requeridos.' });
        return;
      }

      const now = Math.floor(Date.now() / 1000);
      const { rows } = await db.query('SELECT * FROM fs_recovery_tokens WHERE token = $1 AND expires > $2 LIMIT 1', [
        token,
        now,
      ]);
      const tr = rows[0];

      if (!tr || !timingSafeEqual(tr.token, token)) {
        sendJson(res, 200, { success: false, message: 'Token inválido o expirado. Solicita uno nuevo.' });
        return;
      }

      const newHash = await bcrypt.hash(newPass, 10);
      await db.query('UPDATE fs_users SET password_hash = $1 WHERE username = $2', [newHash, tr.username]);
      await db.query('DELETE FROM fs_recovery_tokens WHERE username = $1', [tr.username]);

      console.log(`[FakeStyle Recovery] Contraseña cambiada para '${tr.username}'`);
      sendJson(res, 200, { success: true, message: 'Contraseña actualizada exitosamente.' });
      return;
    }

    sendJson(res, 400, { success: false, message: 'Acción no reconocida.' });
  } catch (e: any) {
    console.error('recovery.ts error:', e);
    sendJson(res, 500, { success: false, message: 'Error interno del servidor al procesar la solicitud de recuperación.' });
  }
}
