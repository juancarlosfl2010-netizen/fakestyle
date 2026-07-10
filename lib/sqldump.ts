// ═══════════════════════════════════════════════════════════════
// FakeStyle | lib/sqldump.ts
// Reemplaza generateMysqlDump()/executeSqlDump() de api/backup.php.
//
// ADAPTACIÓN NECESARIA: el original usaba "SHOW CREATE TABLE" (sólo
// existe en MySQL) para volcar la estructura dinámicamente. Aquí la
// estructura es fija y conocida (fakestyle_supabase_schema.sql), así
// que el dump = ese DDL + INSERTs generados desde los datos en vivo.
// El resultado sigue siendo un único .sql autocontenido y restaurable.
// ═══════════════════════════════════════════════════════════════
import type { Pool } from 'pg';
import fs from 'fs';
import path from 'path';

const TABLES = [
  'fs_system',
  'fs_categories',
  'fs_products',
  'fs_sliders',
  'fs_discount_codes',
  'fs_orders',
  'fs_seasons',
  'fs_backups',
  'fs_push_subscriptions',
  'fs_users',
  'fs_login_attempts',
  'fs_recovery_tokens',
  'fs_analytics',
  'fs_admin_access_log',
  'fs_performance_metrics',
];

function sqlLiteral(v: unknown): string {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (v instanceof Date) return `'${v.toISOString()}'`;
  return `'${String(v).replace(/'/g, "''")}'`;
}

export async function generatePostgresDump(db: Pool): Promise<string> {
  const date = new Date().toISOString();
  let out = '';
  out += '-- ================================================================\n';
  out += '-- FakeStyle | Backup PostgreSQL (Supabase)\n';
  out += `-- Generado: ${date}\n`;
  out += '-- ================================================================\n\n';

  try {
    out += fs.readFileSync(path.join(__dirname, '../fakestyle_supabase_schema.sql'), 'utf8');
    out += '\n\n';
  } catch {
    out += '-- (No se encontró el DDL base; ejecuta fakestyle_supabase_schema.sql primero)\n\n';
  }

  for (const table of TABLES) {
    out += await dumpTable(db, table);
  }

  out += `\n-- ================================================================\n`;
  out += `-- Fin del backup · ${new Date().toISOString()}\n`;
  out += `-- ================================================================\n`;
  return out;
}

async function dumpTable(db: Pool, table: string): Promise<string> {
  let out = `\n-- ──────────────────────────────────────────────────────────\n`;
  out += `-- Datos: ${table}\n`;
  out += `-- ──────────────────────────────────────────────────────────\n`;

  const { rows } = await db.query(`SELECT * FROM ${table}`);
  if (!rows.length) return out + `-- (sin filas)\n`;

  const columns = Object.keys(rows[0]);
  out += `DELETE FROM ${table};\n`;
  out += `INSERT INTO ${table} (${columns.join(', ')}) VALUES\n`;
  const lines = rows.map((row) => '(' + columns.map((c) => sqlLiteral(row[c])).join(', ') + ')');
  out += lines.join(',\n') + ';\n';
  // Reajustar la secuencia si la tabla usa SERIAL/id autoincremental
  out += `SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 1)) WHERE pg_get_serial_sequence('${table}', 'id') IS NOT NULL;\n`;
  return out;
}

/** Ejecuta un dump .sql sentencia por sentencia, ignorando errores de "ya existe". */
export async function executeSqlDump(db: Pool, sql: string): Promise<string[]> {
  const errors: string[] = [];
  const statements = sql
    .split(/;\s*\n/)
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('--'));

  for (const stmt of statements) {
    if (!stmt) continue;
    try {
      await db.query(stmt);
    } catch (e: any) {
      // Ignorar "ya existe" (42P07) y violaciones de unicidad en restauración (23505)
      const code = e?.code;
      if (code !== '42P07' && code !== '23505') {
        errors.push(e?.message ?? String(e));
      }
    }
  }
  return errors;
}
