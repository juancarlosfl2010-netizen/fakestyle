// ═══════════════════════════════════════════════════════════════
// FakeStyle | lib/email.ts
// Reemplaza mail() nativo de PHP (api/recovery.php), que no existe
// en Vercel. Usa Resend (https://resend.com) vía su API HTTP —
// mismo asunto y cuerpo (texto+HTML) que el original.
//
// ADAPTACIÓN NECESARIA: esto es infraestructura, no lógica de
// negocio — el contenido del correo es idéntico al PHP original,
// solo cambia el transporte porque Vercel no tiene sendmail local.
// ═══════════════════════════════════════════════════════════════
import { esc } from './render';
import { DEFAULT_SITE_NAME, DEFAULT_OWNER_EMAIL } from './constants';
const SITE_NAME = process.env.SITE_NAME ?? DEFAULT_SITE_NAME;
const OWNER_EMAIL = process.env.OWNER_EMAIL ?? DEFAULT_OWNER_EMAIL;

export async function sendRecoveryEmail(
  toEmail: string,
  username: string,
  token: string,
  siteUrl: string
): Promise<boolean> {
  const resetUrl = `${siteUrl}/login.html`;

  const textBody = `Hola ${username},

Se ha solicitado la recuperación de tu contraseña en ${SITE_NAME}.

Tu token de recuperación es:

  ${token}

Este token expira en 1 hora.

Pasos para recuperar tu acceso:
1. Visita: ${resetUrl}
2. Haz clic en '¿Olvidaste tu contraseña?'
3. Ingresa tu usuario y luego el token de arriba
4. Establece tu nueva contraseña

Si no solicitaste esto, ignora este correo.

— ${SITE_NAME}
`;

  const htmlBody = `<!DOCTYPE html><html><body style='font-family:Arial,sans-serif;background:#050505;color:#e8e8e8;padding:2rem'>
<div style='max-width:520px;margin:0 auto;background:#111;border:1px solid #2a2a2a;border-radius:12px;overflow:hidden'>
<div style='background:#FF0000;padding:1.5rem 2rem;text-align:center'>
<h1 style='color:#fff;font-size:1.8rem;letter-spacing:2px;margin:0'>FakeStyle.</h1></div>
<div style='padding:2rem'>
<h2 style='color:#e8e8e8;font-size:1rem;margin-bottom:1rem'>Recuperación de contraseña</h2>
<p style='color:#888;font-size:0.9rem;line-height:1.6;margin-bottom:1.5rem'>Hola <strong style='color:#e8e8e8'>${esc(username)}</strong>, se solicitó un token de recuperación para tu cuenta.</p>
<div style='background:#0a0a0a;border:1px dashed #2a2a2a;border-radius:8px;padding:1.5rem;text-align:center;margin-bottom:1.5rem'>
<p style='color:#666;font-size:0.7rem;text-transform:uppercase;letter-spacing:2px;margin-bottom:0.5rem'>Tu token</p>
<code style='font-family:monospace;font-size:1.1rem;color:#FF0000;letter-spacing:2px;word-break:break-all'>${esc(token)}</code>
</div>
<p style='color:#666;font-size:0.8rem;margin-bottom:1.5rem'>Ingresa este token en el formulario de recuperación. <strong style='color:#888'>Expira en 1 hora.</strong></p>
<a href='${esc(resetUrl)}' style='display:inline-block;background:#FF0000;color:#fff;padding:0.85rem 2rem;border-radius:6px;text-decoration:none;font-weight:700;font-size:0.85rem;text-transform:uppercase;letter-spacing:1px'>Ir al Login</a>
</div>
<div style='padding:1rem 2rem;border-top:1px solid #1e1e1e;text-align:center'>
<p style='color:#333;font-size:0.75rem'>Si no solicitaste esto, ignora este correo.</p>
</div></div></body></html>`;

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(
      `[FakeStyle Recovery] RESEND_API_KEY no configurada — token para '${username}' NO enviado por correo.`
    );
    return false;
  }

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: `${SITE_NAME} <noreply@fakestyle.vercel.app>`,
        reply_to: OWNER_EMAIL,
        to: [toEmail],
        subject: `[${SITE_NAME}] Token de recuperación de contraseña`,
        text: textBody,
        html: htmlBody,
      }),
    });
    return resp.ok;
  } catch (e) {
    console.error('sendRecoveryEmail error:', e);
    return false;
  }
}
