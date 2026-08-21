// ═══════════════════════════════════════════════════════════════
// FakeStyle | api/backup.ts — Reescritura 1:1 de api/backup.php
//
// ADAPTACIÓN NECESARIA: Vercel no tiene disco persistente entre
// invocaciones, así que ya no se guarda una copia física del .sql
// en el servidor (el original la guardaba en /backups). El registro
// en fs_backups se mantiene para historial, pero solo el propio
// archivo que el usuario descarga en el momento contiene los datos;
// las entradas antiguas del historial no se pueden re-descargar.
// Recomendado a futuro: subir cada backup a Supabase Storage para
// recuperar la re-descarga histórica (ver MIGRATION_PROGRESS.md).
// ═══════════════════════════════════════════════════════════════
import type { IncomingMessage, ServerResponse } from 'http';
import formidable from 'formidable';
import fs from 'fs';
import { getDB } from '../lib/db';
import { readSession, writeSession } from '../lib/session';
import { sendJson, readJsonBody } from '../lib/cors';
import { timingSafeEqual } from '../lib/security';
import { generatePostgresDump, executeSqlDump } from '../lib/sqldump';
import { ROLE_OWNER } from '../lib/constants';

export const config = { api: { bodyParser: false } };

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const session = await readSession(req);
  if (session.role !== ROLE_OWNER) {
    sendJson(res, 403, { success: false, message: 'Acceso denegado.' });
    return;
  }

  if (req.method === 'POST') {
    const csrf = (req.headers['x-csrf-token'] as string) ?? '';
    if (!csrf || !session.csrf_token || !timingSafeEqual(session.csrf_token, csrf)) {
      sendJson(res, 403, { success: false, message: 'Token de seguridad inválido.' });
      return;
    }
  }

  const url = new URL(req.url ?? '', `http://${req.headers.host}`);
  const action = url.searchParams.get('action') ?? '';
  const db = getDB();

  // ── download ─────────────────────────────────────────────────
  if (req.method === 'GET' && action === 'download') {
    try {
      // Rate limiting: máx 3 backups por hora
      const now = Date.now();
      const oneHourAgo = now - 3600000;
      const backupTimestamps = (session as any).rate_backups || [];
      const recentBackups = backupTimestamps.filter((t: number) => t > oneHourAgo);

      if (recentBackups.length >= 3) {
        sendJson(res, 429, { success: false, message: 'Límite de copias de seguridad excedido. Por seguridad, máximo 3 descargas por hora.' });
        return;
      }

      recentBackups.push(now);
      (session as any).rate_backups = recentBackups;
      await writeSession(res, session);

      const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const filename = `fakestyle_backup_${dateStr}.sql`;
      const sql = await generatePostgresDump(db);

      await db.query('INSERT INTO fs_backups (filename) VALUES ($1)', [filename]);

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', Buffer.byteLength(sql));
      res.setHeader('Cache-Control', 'no-cache');
      res.end(sql);
    } catch (e: any) {
      console.error('[backup.ts] download error:', e);
      sendJson(res, 500, { success: false, message: 'Error interno al generar la copia de seguridad.' });
    }
    return;
  }

  // ── list ─────────────────────────────────────────────────────
  if (req.method === 'GET' && action === 'list') {
    try {
      const { rows } = await db.query(
        'SELECT id, filename, created_at FROM fs_backups ORDER BY id DESC LIMIT 50'
      );
      const list = rows.map((r) => ({
        id: Number(r.id),
        filename: r.filename,
        date: new Date(r.created_at).toLocaleString('es-SV'),
        size: '—', // sin almacenamiento físico persistente en Vercel
      }));
      sendJson(res, 200, { success: true, backups: list });
    } catch (e: any) {
      console.error('[backup.ts] list error:', e);
      sendJson(res, 500, { success: false, message: 'Error interno del servidor al listar las copias de seguridad.' });
    }
    return;
  }

  // ── restore ──────────────────────────────────────────────────
  if (req.method === 'POST' && action === 'restore') {
    try {
      const form = formidable({ maxFileSize: 25 * 1024 * 1024 });
      const [, files] = await form.parse(req as any);
      const fileArr = files.sqlfile;
      const file = Array.isArray(fileArr) ? fileArr[0] : fileArr;
      if (!file) {
        sendJson(res, 400, { success: false, message: 'No se recibió ningún archivo.' });
        return;
      }

      const origName = file.originalFilename ?? 'backup.sql';
      const ext = origName.split('.').pop()?.toLowerCase() ?? '';
      if (!['sql', 'gz'].includes(ext)) {
        sendJson(res, 400, { success: false, message: 'Solo se aceptan archivos .sql o .sql.gz' });
        return;
      }

      let sql: string;
      if (ext === 'gz') {
        const zlib = await import('zlib');
        sql = zlib.gunzipSync(fs.readFileSync(file.filepath)).toString('utf8');
      } else {
        sql = fs.readFileSync(file.filepath, 'utf8');
      }

      if (!sql) {
        sendJson(res, 400, { success: false, message: 'El archivo está vacío o no se pudo leer.' });
        return;
      }

      if (!sql.toLowerCase().includes('fs_products') && !sql.toLowerCase().includes('fs_orders')) {
        sendJson(res, 400, { success: false, message: 'El archivo no parece un backup de FakeStyle.' });
        return;
      }

      const errors = await executeSqlDump(db, sql);
      if (errors.length) {
        sendJson(res, 200, {
          success: true,
          message: `Restaurado con ${errors.length} advertencia(s). Revisa el log.`,
          warnings: errors.slice(0, 5),
        });
      } else {
        const filename =
          'restore_' + new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-') + '_' + origName.replace(/[^a-zA-Z0-9._-]/g, '_');
        await db.query('INSERT INTO fs_backups (filename) VALUES ($1)', [filename]);
        sendJson(res, 200, { success: true, message: 'Base de datos restaurada correctamente.' });
      }
    } catch (e: any) {
      console.error('[backup.ts] restore error:', e);
      sendJson(res, 500, { success: false, message: 'Error interno del servidor durante la restauración de la base de datos.' });
    }
    return;
  }

  // ── delete ───────────────────────────────────────────────────
  if (req.method === 'POST' && action === 'delete') {
    const body = await readJsonBody<{ id?: number }>(req);
    const id = parseInt(String(body.id ?? 0), 10) || 0;
    if (id <= 0) {
      sendJson(res, 200, { success: false, message: 'ID inválido.' });
      return;
    }
    try {
      await db.query('DELETE FROM fs_backups WHERE id = $1', [id]);
      sendJson(res, 200, { success: true, message: 'Registro eliminado.' });
    } catch (e: any) {
      console.error('[backup.ts] delete error:', e);
      sendJson(res, 500, { success: false, message: 'Error interno al intentar eliminar el registro de copia de seguridad.' });
    }
    return;
  }

  sendJson(res, 400, { success: false, message: 'Acción no reconocida.' });
}
