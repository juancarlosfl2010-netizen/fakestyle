// ═══════════════════════════════════════════════════════════════
// FakeStyle | lib/render.ts — helpers compartidos de HTML/plantillas
// ═══════════════════════════════════════════════════════════════
import type { ServerResponse } from 'http';

export function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function money(n: unknown): string {
  return (Number(n) || 0).toFixed(2);
}

export function nl2br(s: string): string {
  return s.replace(/\n/g, '<br>');
}

/** Equivalente a json_encode(..., JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_QUOT) para embeber en <script>. */
export function jsonForScript(v: unknown): string {
  return JSON.stringify(v)
    .replace(/</g, '\\u003C')
    .replace(/>/g, '\\u003E')
    .replace(/&/g, '\\u0026');
}

export function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, '');
}

export function safeJson<T>(s: string | null | undefined, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

/** Helper para responder HTML (reemplaza la función send() duplicada en varios archivos) */
export function sendHtml(res: ServerResponse, html: string): void {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(html);
}
