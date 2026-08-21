// FakeStyle | scripts/fix-encoding.mjs
// Detecta y corrige texto doble-codificado (UTF-8 interpretado como Windows-1252
// y re-guardado como UTF-8) en todas las columnas de texto de la base de datos.
//
// Uso:
//   node scripts/fix-encoding.mjs            -> --dry-run (solo informa)
//   node scripts/fix-encoding.mjs --apply    -> aplica las correcciones
//
// Lee DATABASE_URL desde process.env (cargar antes con el archivo .env de Vercel).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Pool } from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));

// ── Mapa inverso Windows-1252 (byte -> carácter Unicode) para revertir mojibake ──
const CP1252_TO_BYTE = {
  '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87,
  'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e,
  '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97,
  '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f,
};

/**
 * Intenta revertir la doble codificación cp1252->UTF-8 de un string.
 * Devuelve {value, changed:false} si no parece mojibake (para no dañar datos correctos).
 */
function tryFix(s) {
  if (typeof s !== 'string' || s.length === 0) return { value: s, changed: false };

  // ¿Todos los caracteres son interpretables como un byte cp1252 individual?
  let allInterp = true;
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (cp <= 0x7f) continue;
    if (cp >= 0xa0 && cp <= 0xff) continue;
    if (CP1252_TO_BYTE[ch] !== undefined) continue;
    allInterp = false;
    break;
  }
  if (!allInterp) return { value: s, changed: false }; // ya tiene Unicode real -> correcto

  const bytes = [];
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (cp <= 0x7f) bytes.push(cp);
    else if (cp >= 0xa0 && cp <= 0xff) bytes.push(cp);
    else bytes.push(CP1252_TO_BYTE[ch]);
  }

  let fixed;
  try {
    fixed = Buffer.from(bytes).toString('utf8');
  } catch {
    return { value: s, changed: false };
  }
  if (fixed.includes('�') || fixed === s) return { value: s, changed: false };
  return { value: fixed, changed: true };
}

/** Recorre recursivamente un valor y corrige todos los strings. */
function deepFix(value) {
  let changed = false;
  const walk = (v) => {
    if (typeof v === 'string') {
      const r = tryFix(v);
      if (r.changed) { changed = true; return r.value; }
      return v;
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') {
      const out = {};
      for (const k of Object.keys(v)) out[k] = walk(v[k]);
      return out;
    }
    return v;
  };
  return { value: walk(value), changed };
}

// Tablas y columnas a revisar. json:true => el texto contiene JSON embebido.
const TARGETS = [
  { table: 'fs_system', cols: [{ name: 'config_value', json: true }] },
  { table: 'fs_categories', cols: [{ name: 'name' }] },
  { table: 'fs_products', cols: [
    { name: 'name' }, { name: 'category' }, { name: 'description' }, { name: 'img' },
    { name: 'sizes', json: true }, { name: 'colors', json: true }, { name: 'material' },
    { name: 'gramaje' }, { name: 'acabado' }, { name: 'origen' }, { name: 'cuidado' },
    { name: 'spec_notas' },
  ] },
  { table: 'fs_sliders', cols: [
    { name: 'tag' }, { name: 'title' }, { name: 'descr' }, { name: 'img' },
    { name: 'style', json: true },
  ] },
  { table: 'fs_discount_codes', cols: [{ name: 'code' }, { name: 'campaign' }] },
  { table: 'fs_orders', cols: [
    { name: 'customer' }, { name: 'phone' }, { name: 'address' }, { name: 'notes' },
    { name: 'items', json: true }, { name: 'items_array', json: true }, { name: 'size' },
    { name: 'color' }, { name: 'shipping_zone' }, { name: 'discount_code' },
  ] },
  { table: 'fs_seasons', cols: [{ name: 'name' }, { name: 'data', json: true }] },
  { table: 'fs_users', cols: [{ name: 'username' }, { name: 'email' }] },
];

const APPLY = process.argv.includes('--apply');
const DRY = !APPLY;

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('ERROR: DATABASE_URL no está definida en el entorno.');
  process.exit(1);
}

const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
  max: 1,
});

let totalFixed = 0;
const report = [];

async function getPk(table) {
  const r = await pool.query(
    `SELECT a.attname AS col
     FROM pg_index i
     JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
     WHERE i.indrelid = $1::regclass AND i.indisprimary`,
    [table]
  );
  return r.rows[0]?.col ?? 'id';
}

async function main() {
  for (const { table, cols } of TARGETS) {
    for (const col of cols) {
      const pkCol = await getPk(table);
      const rows = await pool.query(`SELECT ${pkCol} AS pk, ${col.name} AS val FROM ${table}`);
      for (const row of rows.rows) {
        const raw = row.val;
        if (raw == null) continue;

        let fixed, changed = false;
        if (col.json) {
          let parsed;
          let isJson = true;
          try { parsed = JSON.parse(raw); }
          catch { isJson = false; parsed = raw; }
          if (isJson) {
            const r = deepFix(parsed);
            if (r.changed) { changed = true; fixed = JSON.stringify(r.value); }
          } else {
            const r = tryFix(raw);
            if (r.changed) { changed = true; fixed = r.value; }
          }
        } else {
          const r = tryFix(raw);
          if (r.changed) { changed = true; fixed = r.value; }
        }

        if (changed) {
          totalFixed++;
          report.push({
            table,
            column: col.name,
            pk: row.pk,
            before: String(raw).slice(0, 120).replace(/\n/g, ' '),
            after: String(fixed).slice(0, 120).replace(/\n/g, ' '),
          });
          if (APPLY) {
            await pool.query(
              `UPDATE ${table} SET ${col.name} = $1 WHERE ${pkCol} = $2`,
              [fixed, row.pk]
            );
          }
        }
      }
    }
  }

  await pool.end();

  console.log('\n══════════════════════════════════════════════════════════════');
  console.log(`MODO: ${APPLY ? 'APLICAR CORRECCIONES' : 'SOLO INFORME (dry-run)'}`);
  console.log(`Valores a corregir: ${totalFixed}`);
  console.log('══════════════════════════════════════════════════════════════');
  for (const r of report) {
    console.log(`\n[${r.table}.${r.column}] pk=${r.pk}`);
    console.log(`  ANTES:  ${r.before}`);
    console.log(`  DESPUÉS: ${r.after}`);
  }
  if (DRY && totalFixed > 0) {
    console.log('\n(Ejecuta con --apply para aplicar las correcciones.)');
  }
}

main().catch(async (e) => {
  console.error('FALLO:', e);
  try { await pool.end(); } catch {}
  process.exit(1);
});
