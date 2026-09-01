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
import { timingSafeEqual } from '../lib/security';
import { ROLE_OWNER, UPLOAD_MAX_FILE_SIZE, IMAGE_ALLOWED_MIME, IMAGE_EXT_MAP, WEBP_QUALITY, SUPABASE_STORAGE_BUCKET } from '../lib/constants';

export const config = { api: { bodyParser: false } };

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  setCorsHeaders(req, res);
  const session = await readSession(req);
  if (session.role !== ROLE_OWNER) {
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

  const form = formidable({ maxFileSize: UPLOAD_MAX_FILE_SIZE });
  const [fields, files] = await form.parse(req as any);
  
  const fileArr = files.image;
  const file = Array.isArray(fileArr) ? fileArr[0] : fileArr;
  
  const isLogoRaw = fields.isLogo;
  const isLogoVal = Array.isArray(isLogoRaw) ? isLogoRaw[0] : isLogoRaw;
  const isLogo = isLogoVal === 'true';

  if (!file) {
    sendJson(res, 200, { success: false, message: 'No se recibió ninguna imagen.' });
    return;
  }

  const mimeType = file.mimetype ?? '';
  if (!IMAGE_ALLOWED_MIME.includes(mimeType)) {
    sendJson(res, 200, { success: false, message: 'Tipo no permitido. Solo imágenes JPG, PNG, GIF, WEBP, SVG, AVIF.' });
    return;
  }

  let ext = IMAGE_EXT_MAP[mimeType] ?? (file.originalFilename?.split('.').pop() ?? 'bin');
  let buffer = fs.readFileSync(file.filepath);
  let finalMime = mimeType;
  let converted = false;

  // ── Convertir JPG/PNG a WebP (equivalente a imagewebp() de GD) ──
  const convertible = mimeType === 'image/jpeg' || mimeType === 'image/jpg' || mimeType === 'image/png' || mimeType === 'image/svg+xml';
  let convertedToWebP = false;
  if (convertible) {
    try {
      buffer = Buffer.from(await sharp(buffer).webp({ quality: WEBP_QUALITY }).toBuffer());
      ext = 'webp';
      finalMime = 'image/webp';
      converted = true;
      convertedToWebP = true;
    } catch (e) {
      console.error('upload.ts webp conversion error:', e);
    }
  }

  // ── Generate Light Mode variant (black silhouette with preserved alpha) ──
  let lightBuffer: Buffer | null = null;
  // Generate for all image types (after conversion, everything is webp/png/jpeg)
  if (isLogo && (finalMime === 'image/webp' || finalMime === 'image/png' || finalMime === 'image/jpeg')) {
    try {
      // Create black silhouette preserving alpha channel
      lightBuffer = await sharp(buffer)
        .linear([0, 0, 0, 1], [0, 0, 0, 0])  // RGB=0, preserve Alpha
        .webp({ quality: WEBP_QUALITY })
        .toBuffer();
    } catch (e) {
      console.error('upload.ts light version generation error:', e);
    }
  }

  const newName = `fs_${Date.now()}_${Math.random().toString(36).slice(2, 10)}.${ext}`;

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET ?? SUPABASE_STORAGE_BUCKET;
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

  let lightUrl: string | undefined = undefined;
  if (lightBuffer) {
    // Light version always saved as .webp
    const lightName = newName.replace(`.${ext}`, `_light.webp`);
    const { error: lightError } = await supabase.storage.from(bucket).upload(lightName, lightBuffer, {
      contentType: 'image/webp',
      upsert: false,
    });
    if (!lightError) {
      const { data: pubLight } = supabase.storage.from(bucket).getPublicUrl(lightName);
      lightUrl = pubLight.publicUrl;
    }
  }

  sendJson(res, 200, {
    success: true,
    url: pub.publicUrl,
    lightUrl,
    filename: newName,
    sizeMB: Math.round((buffer.length / 1024 / 1024) * 100) / 100,
    mime: finalMime,
    converted,
  });
}
