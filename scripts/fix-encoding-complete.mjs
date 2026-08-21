#!/usr/bin/env node
// =============================================================
// FakeStyle | scripts/fix-encoding-complete.mjs
// Auditoría completa de codificación de caracteres UTF-8.
//
// Modo informe (dry-run, por defecto):
//   node scripts/fix-encoding-complete.mjs
//
// Modo corrección (aplica cambios):
//   node scripts/fix-encoding-complete.mjs --apply
// =============================================================

import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const APPLY = process.argv.includes('--apply');

// ── CP1252 → byte reverse map (para revertir mojibake) ─────────────────────
// Cuando UTF-8 bytes son leídos como Windows-1252 y re-guardados como UTF-8,
// el carácter Unicode resultante puede mapearse de vuelta al byte original
// usando esta tabla inversa.
const CP1252_UNICODE_TO_BYTE = {
  0x20AC: 0x80, // €
  0x201A: 0x82, // ‚
  0x0192: 0x83, // ƒ
  0x201E: 0x84, // „
  0x2026: 0x85, // …
  0x2020: 0x86, // †
  0x2021: 0x87, // ‡
  0x02C6: 0x88, // ˆ
  0x2030: 0x89, // ‰
  0x0160: 0x8A, // Š
  0x2039: 0x8B, // ‹
  0x0152: 0x8C, // Œ
  0x017D: 0x8E, // Ž
  0x2018: 0x91, // '
  0x2019: 0x92, // '
  0x201C: 0x93, // "
  0x201D: 0x94, // "
  0x2022: 0x95, // •
  0x2013: 0x96, // –
  0x2014: 0x97, // —
  0x02DC: 0x98, // ˜
  0x2122: 0x99, // ™
  0x0161: 0x9A, // š
  0x203A: 0x9B, // ›
  0x0153: 0x9C, // œ
  0x017E: 0x9E, // ž
  0x0178: 0x9F, // Ÿ
};

/**
 * Obtiene el byte CP1252 correspondiente a un codepoint Unicode.
 * Devuelve null si el codepoint no es mapeable a un byte CP1252.
 */
function unicodeToCp1252Byte(cp) {
  if (cp <= 0x7F) return cp;                     // ASCII
  if (cp >= 0xA0 && cp <= 0xFF) return cp;        // Latin-1 directo
  if (cp >= 0x00 && cp <= 0x1F) return cp;        // Controles C0
  if (cp >= 0x80 && cp <= 0x9F) return cp;        // Controles C1 no mapeados
  if (CP1252_UNICODE_TO_BYTE[cp] !== undefined) return CP1252_UNICODE_TO_BYTE[cp];
  return null;
}

/**
 * Revierte el doble-encoding CP1252→UTF-8 (mojibake) en el contenido de un archivo.
 *
 * Algoritmo:
 * 1. Recorre el string carácter a carácter.
 * 2. Cuando encuentra un char cuyo codepoint mapea a un byte ≥ 0xC0 en CP1252
 *    (inicio de secuencia multi-byte UTF-8), intenta leer los N bytes siguientes
 *    y decodificarlos como UTF-8 válido.
 * 3. Si el resultado es UTF-8 válido (sin U+FFFD) y diferente al input,
 *    reemplaza la secuencia; de lo contrario, deja el carácter sin tocar.
 *
 * Esto revierte emojis de 4 bytes (🌙, 🎯, etc.) y caracteres multi-byte
 * (tildes, ñ, etc.) que hayan sido doblemente codificados.
 */
function revertMojibake(content) {
  let result = '';
  let fixCount = 0;
  const chars = [...content]; // itera por codepoints (maneja surrogates)
  let i = 0;

  while (i < chars.length) {
    const cp = chars[i].codePointAt(0);
    const byte0 = unicodeToCp1252Byte(cp);

    // ¿Es el primer byte de una secuencia UTF-8 multi-byte?
    if (byte0 !== null && byte0 >= 0xC0) {
      let seqLen;
      if (byte0 >= 0xF0)      seqLen = 4; // Secuencia de 4 bytes (emojis, etc.)
      else if (byte0 >= 0xE0) seqLen = 3; // Secuencia de 3 bytes
      else                    seqLen = 2; // Secuencia de 2 bytes (tildes, ñ…)

      const seqChars = chars.slice(i, i + seqLen);
      if (seqChars.length < seqLen) {
        result += chars[i];
        i++;
        continue;
      }

      // Convertir cada char de la secuencia a su byte CP1252
      const bytes = [];
      let allMappable = true;
      for (const ch of seqChars) {
        const b = unicodeToCp1252Byte(ch.codePointAt(0));
        if (b === null) { allMappable = false; break; }
        bytes.push(b);
      }

      if (!allMappable) { result += chars[i]; i++; continue; }

      // Verificar que los bytes de continuación sean válidos (10xxxxxx)
      let continuationsOk = true;
      for (let j = 1; j < bytes.length; j++) {
        if ((bytes[j] & 0xC0) !== 0x80) { continuationsOk = false; break; }
      }

      if (!continuationsOk) { result += chars[i]; i++; continue; }

      // Intentar decodificar la secuencia como UTF-8
      try {
        const decoded = Buffer.from(bytes).toString('utf8');
        const original = seqChars.join('');
        if (!decoded.includes('\uFFFD') && decoded !== original) {
          result += decoded;
          i += seqLen;
          fixCount++;
          continue;
        }
      } catch (_) { /* no op */ }

      result += chars[i];
      i++;
    } else {
      result += chars[i];
      i++;
    }
  }

  return { content: result, fixCount };
}

// ── BOM detection ───────────────────────────────────────────────────────────
function hasBOM(buffer) {
  return buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF;
}

function stripBOM(buffer) {
  return hasBOM(buffer) ? buffer.slice(3) : buffer;
}

// ── Auditoría de archivos ───────────────────────────────────────────────────
const AUDIT_EXTENSIONS = new Set([
  '.html', '.css', '.js', '.ts', '.json', '.mjs', '.cjs',
  '.sql', '.txt', '.md', '.php', '.env',
]);

const SKIP_DIRS = new Set(['node_modules', '.git', '.vercel', 'uploads']);

function* walkFiles(dir) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) { yield* walkFiles(full); }
    else if (AUDIT_EXTENSIONS.has(extname(entry).toLowerCase())) { yield full; }
  }
}

// ── Archivos específicos que requieren corrección de mojibake ───────────────
// (el algoritmo sólo se aplica a archivos JS/TS/HTML con contenido de usuario)
const MOJIBAKE_FILES = new Set(['admin.js', 'app.js']);

// ── Reporte ─────────────────────────────────────────────────────────────────
const report = {
  bomFixed: [],
  mojibakeFixed: [],
  fffdFound: [],
  clean: [],
  errors: [],
};

let totalIssues = 0;

for (const filepath of walkFiles(ROOT)) {
  const rel = relative(ROOT, filepath);
  const filename = rel.split(/[\\/]/).pop();

  try {
    const raw = readFileSync(filepath);
    const hadBOM = hasBOM(raw);
    const noBOM = stripBOM(raw);
    const content = noBOM.toString('utf8');

    // Check for replacement chars (síntoma de archivo no-UTF-8 leído como UTF-8)
    const hasReplacement = content.includes('\uFFFD');

    let newContent = content;
    let bomFixed = false;
    let mojibakeFixed = 0;

    // 1. Eliminar BOM si existe
    if (hadBOM) {
      bomFixed = true;
      totalIssues++;
    }

    // 2. Revertir mojibake en archivos JS seleccionados
    if (MOJIBAKE_FILES.has(filename)) {
      const { content: fixed, fixCount } = revertMojibake(content);
      newContent = fixed;
      mojibakeFixed = fixCount;
      if (fixCount > 0) totalIssues += fixCount;
    }

    // 3. Registrar U+FFFD
    if (hasReplacement) {
      const count = (content.match(/\uFFFD/g) || []).length;
      report.fffdFound.push({ file: rel, count });
      totalIssues += count;
    }

    // Registrar y aplicar cambios
    if (bomFixed || mojibakeFixed > 0) {
      const entry = { file: rel, bomFixed, mojibakeFixed };
      if (bomFixed) report.bomFixed.push(entry);
      if (mojibakeFixed > 0) report.mojibakeFixed.push(entry);

      if (APPLY) {
        const outBuf = Buffer.from(newContent, 'utf8');
        writeFileSync(filepath, outBuf);
      }
    } else if (!hasReplacement) {
      report.clean.push(rel);
    }

  } catch (e) {
    report.errors.push({ file: rel, error: e.message });
  }
}

// ── Impresión del reporte ───────────────────────────────────────────────────
console.log('\n═══════════════════════════════════════════════════════════════════');
console.log(`FakeStyle — Auditoría de Encoding UTF-8`);
console.log(`Modo: ${APPLY ? 'APLICAR CORRECCIONES' : 'SOLO INFORME (dry-run)'}`);
console.log('═══════════════════════════════════════════════════════════════════\n');

if (report.bomFixed.length > 0) {
  console.log(`🔧 BOM UTF-8 detectado (${report.bomFixed.length} archivo${report.bomFixed.length > 1 ? 's' : ''}):`);
  for (const e of report.bomFixed) {
    console.log(`   ${APPLY ? '✅' : '⚠️'} ${e.file}  [EF BB BF eliminado]`);
  }
  console.log();
}

if (report.mojibakeFixed.length > 0) {
  console.log(`🔧 Mojibake (emojis/caracteres corruptos) encontrado:`);
  for (const e of report.mojibakeFixed) {
    console.log(`   ${APPLY ? '✅' : '⚠️'} ${e.file}  [${e.mojibakeFixed} secuencias corregidas]`);
  }
  console.log();
}

if (report.fffdFound.length > 0) {
  console.log(`⚠️  Caracteres de reemplazo U+FFFD encontrados:`);
  for (const e of report.fffdFound) {
    console.log(`   ❌ ${e.file}  [${e.count} ocurrencias]`);
  }
  console.log('   NOTA: Estos archivos tienen texto que no es UTF-8 válido.');
  console.log('         Revisar manualmente su contenido.\n');
}

console.log(`─────────────────────────────────────────────────────────────────`);
console.log(`Total de problemas encontrados: ${totalIssues}`);
console.log(`Archivos limpios: ${report.clean.length}`);
if (report.errors.length > 0) {
  console.log(`Errores: ${report.errors.length}`);
  for (const e of report.errors) console.log(`   ❌ ${e.file}: ${e.error}`);
}

if (!APPLY && totalIssues > 0) {
  console.log('\n💡 Para aplicar todas las correcciones, ejecuta:');
  console.log('   node scripts/fix-encoding-complete.mjs --apply\n');
} else if (APPLY) {
  console.log('\n✅ Todas las correcciones han sido aplicadas.\n');
} else {
  console.log('\n✅ No se encontraron problemas de encoding.\n');
}
