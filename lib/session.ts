// ═══════════════════════════════════════════════════════════════
// FakeStyle | lib/session.ts
// Reemplaza $_SESSION de PHP (startSecureSession en config.php).
//
// PHP guarda la sesión en el DISCO del servidor y solo manda al
// cliente un ID de cookie. Vercel no tiene disco persistente entre
// invocaciones, así que la sesión completa se guarda CIFRADA Y
// FIRMADA dentro de la propia cookie (con iron-session). El cliente
// nunca puede leerla ni modificarla sin la SESSION_PASSWORD del
// servidor — mismo nivel de seguridad, sin servidor con estado.
//
// Esto reemplaza: role, user, csrf_token, csrf_order_token,
// rate_order_*, my_orders, analytics_* — todo lo que el PHP
// original guardaba en $_SESSION.
// ═══════════════════════════════════════════════════════════════
import { sealData, unsealData } from 'iron-session';
import * as cookie from 'cookie';
import type { IncomingMessage, ServerResponse } from 'http';

export interface FsSessionData {
  user?: string;
  role?: string;
  csrf_token?: string;
  csrf_order_token?: string;
  /** Timestamps (epoch ms) de pedidos recientes por IP (rate limit de order.php) */
  rate_order?: Record<string, number[]>;
  /** IDs de pedidos creados en esta sesión (para el tracker público) */
  my_orders?: number[];
  /** Última vez (epoch ms) que se registró cada evento de analytics en esta sesión */
  analytics?: Record<string, number>;
}

const COOKIE_NAME = 'fs_session';
const TTL_SECONDS = 60 * 60 * 24 * 7; // 7 días, igual de holgado que la sesión PHP por defecto

function getPassword(): string {
  const pwd = process.env.SESSION_PASSWORD;
  if (!pwd || pwd.length < 32) {
    throw new Error(
      'SESSION_PASSWORD debe estar configurada y tener al menos 32 caracteres. ' +
        'Genera una con: openssl rand -base64 32'
    );
  }
  return pwd;
}

/** Lee y descifra la sesión actual desde la cookie de la petición. */
export async function readSession(req: IncomingMessage): Promise<FsSessionData> {
  const raw = req.headers.cookie ?? '';
  const parsed = cookie.parse(raw);
  const sealed = parsed[COOKIE_NAME];
  if (!sealed) return {};

  try {
    return await unsealData<FsSessionData>(sealed, { password: getPassword() });
  } catch {
    // Cookie corrupta, expirada o manipulada: tratar como sesión vacía
    // (mismo comportamiento que una sesión PHP inválida/expirada).
    return {};
  }
}

/** Cifra y escribe la sesión en la respuesta (Set-Cookie). */
export async function writeSession(res: ServerResponse, data: FsSessionData): Promise<void> {
  const sealed = await sealData(data, { password: getPassword(), ttl: TTL_SECONDS });

  const isProd = process.env.NODE_ENV === 'production';
  const serialized = cookie.serialize(COOKIE_NAME, sealed, {
    httpOnly: true, // igual que cookie_httponly de PHP
    secure: isProd, // igual que cookie_secure (solo HTTPS en producción)
    sameSite: 'strict', // igual que cookie_samesite Strict
    path: '/',
    maxAge: TTL_SECONDS,
  });

  appendSetCookie(res, serialized);
}

/** Borra la cookie de sesión (equivalente a session_destroy()). */
export function destroySession(res: ServerResponse): void {
  const serialized = cookie.serialize(COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
  appendSetCookie(res, serialized);
}

/** Permite añadir múltiples Set-Cookie sin pisar otras cabeceras. */
function appendSetCookie(res: ServerResponse, value: string): void {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', value);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, value]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), value]);
  }
}

/** Genera un token aleatorio hex, equivalente a bin2hex(random_bytes(32)) en PHP. */
export function randomToken(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  // Node 18+ / Vercel runtime expone crypto global (Web Crypto).
  crypto.getRandomValues(arr);
  return Buffer.from(arr).toString('hex');
}
