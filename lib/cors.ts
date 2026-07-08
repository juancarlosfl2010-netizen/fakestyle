// ═══════════════════════════════════════════════════════════════
// FakeStyle | lib/cors.ts
// Reemplaza setCorsHeaders() de api/config.php — CORS restringido
// al mismo origen (misma lógica exacta, solo cambia el lenguaje).
// ═══════════════════════════════════════════════════════════════
import type { IncomingMessage, ServerResponse } from 'http';

export function setCorsHeaders(req: IncomingMessage, res: ServerResponse): void {
  const proto =
    (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0] ?? 'https';
  const host = req.headers.host ?? '';
  const origin = (req.headers.origin as string | undefined) ?? '';
  const selfOrigin = `${proto}://${host}`;

  res.setHeader('Access-Control-Allow-Origin', origin === selfOrigin ? origin : selfOrigin);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
}

/** Helper para responder JSON con el status dado, sin repetir boilerplate. */
export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  if (!res.getHeader('Content-Type')) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
  }
  res.end(JSON.stringify(body));
}

/** Lee y parsea el body JSON de la petición (equivalente a php://input + json_decode). */
export async function readJsonBody<T = Record<string, unknown>>(
  req: IncomingMessage
): Promise<T> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(chunk as Buffer);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {} as T;
  try {
    return JSON.parse(raw) as T;
  } catch (e) {
    console.warn('readJsonBody: JSON parse error:', (e as Error)?.message);
    return {} as T;
  }
}
