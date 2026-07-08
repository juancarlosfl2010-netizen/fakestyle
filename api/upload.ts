// ═══════════════════════════════════════════════════════════════
// FakeStyle | api/upload.ts — Reescritura de api/upload.php
//
// ADAPTACIÓN NECESARIA: el filesystem de Vercel es efímero (no hay
// carpeta /uploads persistente como en un hosting compartido), así
// que las imágenes se suben a Supabase Storage. La conversión a
// WebP que hacía GD ahora la hace 'sharp' (misma idea: JPG/PNG → WebP
// calidad 82, preservando el canal alpha en PNG).
// ═══════════════════════════════════════════════════════════════
import type { IncomingMessage, ServerResponse } from 'http';
import formidable from 'formidable';
import fs from 'fs';
import sharp from 'sharp';
import { createClient } from '@supabase/supabase-js';
import { readSession } from '../lib/session';
import { setCorsHeaders, sendJson } from '../lib/cors';

export const config = { api: { bodyParser: false } };

const ALLOWED_MIME = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml', 'image/avif'];
const EXT_MAP: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/avif': 'avif',
};

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  setCorsHeaders(req, res);
  const session = await readSession(req);
  if (session.role !== 'propietario') {
    sendJson(res, 403, { success: false, message: 'Acceso denegado. Debes iniciar sesión como administrador.' });
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { success: false, message: 'Método no permitido' });
    return;
  }

  const csrfHeader = (req.headers['x-csrf-token'] as string) ?? '';
  if (!csrfHeader || !session.csrf_token || !timingSafeEqual(session.csrf_token, csrfHeader)) {
    sendJson(res, 403, { success: false, message: 'Token de seguridad CSRF inválido.' });
    return;
  }

  const form = formidable({ maxFileSize: 15 * 1024 * 1024 });
  const [, files] = await form.parse(req as any);
  const fileArr = files.image;
  const file = Array.isArray(fileArr) ? fileArr[0] : fileArr;

  if (!file) {
    sendJson(res, 200, { success: false, message: 'No se recibió ninguna imagen.' });
    return;
  }

  const mimeType = file.mimetype ?? '';
  if (!ALLOWED_MIME.includes(mimeType)) {
    sendJson(res, 200, { success: false, message: 'Tipo no permitido. Solo imágenes JPG, PNG, GIF, WEBP, SVG, AVIF.' });
    return;
  }

  let ext = EXT_MAP[mimeType] ?? (file.originalFilename?.split('.').pop() ?? 'bin');
  let buffer = fs.readFileSync(file.filepath);
  let finalMime = mimeType;
  let converted = false;

  // ── Convertir JPG/PNG a WebP (equivalente a imagewebp() de GD) ──
  const convertible = mimeType === 'image/jpeg' || mimeType === 'image/jpg' || mimeType === 'image/png';
  if (convertible) {
    try {
      buffer = await sharp(buffer).webp({ quality: 82 }).toBuffer();
      ext = 'webp';
      finalMime = 'image/webp';
      converted = true;
    } catch (e) {
      console.error('upload.ts webp conversion error:', e);
    }
  }

  const newName = `fs_${Date.now()}_${Math.random().toString(36).slice(2, 10)}.${ext}`;

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET ?? 'uploads';
  if (!supabaseUrl || !serviceKey) {
    sendJson(res, 500, {
      success: false,
      message: 'Almacenamiento no configurado (faltan SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).',
    });
    return;
  }

  const supabase = createClient(supabaseUrl, serviceKey);
  const { error } = await supabase.storage.from(bucket).upload(newName, buffer, {
    contentType: finalMime,
    upsert: false,
  });

  if (error) {
    sendJson(res, 500, { success: false, message: 'Error al guardar la imagen: ' + error.message });
    return;
  }

  const { data: pub } = supabase.storage.from(bucket).getPublicUrl(newName);

  sendJson(res, 200, {
    success: true,
    url: pub.publicUrl,
    filename: newName,
    sizeMB: Math.round((buffer.length / 1024 / 1024) * 100) / 100,
    mime: finalMime,
    converted,
  });
}
