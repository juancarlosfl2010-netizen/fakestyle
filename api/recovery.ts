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

const OWNER_EMAIL = process.env.OWNER_EMAIL ?? 'fakestyle2026@outlook.com';

function isValidEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  setCorsHeaders(req, res);
  const db = getDB();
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

    const { rows } = await db.query('SELECT username, email FROM fs_users WHERE username = $1 LIMIT 1', [user]);
    const userFound = rows[0];

    const genericOk = { success: true, message: 'Si el usuario existe, el token fue enviado al correo registrado.' };
    if (!userFound) {
      sendJson(res, 200, genericOk);
      return;
    }

    const now = Math.floor(Date.now() / 1000);
    const { rows: activeRows } = await db.query(
      'SELECT COUNT(*)::int AS c FROM fs_recovery_tokens WHERE username = $1 AND expires > $2',
      [user, now]
    );
    if ((activeRows[0]?.c ?? 0) >= 3) {
      sendJson(res, 200, genericOk);
      return;
    }

    await db.query('DELETE FROM fs_recovery_tokens WHERE username = $1 AND expires <= $2', [user, now]);

    const token = crypto.randomBytes(16).toString('hex');
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ?? req.socket.remoteAddress ?? 'unknown';
    await db.query('INSERT INTO fs_recovery_tokens (username, token, expires, ip) VALUES ($1,$2,$3,$4)', [
      user,
      token,
      now + 3600,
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

    if (!token || newPass.length < 8) {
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
}
