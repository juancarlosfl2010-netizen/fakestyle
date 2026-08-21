// ═══════════════════════════════════════════════════════════════
// FakeStyle | lib/db.ts
// Reemplaza api/config.php → getDB()
// Pool de conexiones PostgreSQL (Supabase) para funciones serverless.
// ═══════════════════════════════════════════════════════════════
import { Pool, type QueryResultRow } from 'pg';

let pool: Pool | null = null;

/**
 * Devuelve un pool de conexiones reutilizable entre invocaciones
 * "calientes" de la misma instancia de función serverless.
 * Equivalente al `static $pdo` de config.php.
 */
export function getDB(): Pool {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL no está configurada.');
  }

  pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
    // Forzar UTF-8 en la conexión: evita cualquier doble codificación
    // (mojibake tipo "â—†") si la base de datos negociara otro encoding.
    client_encoding: 'UTF8',
    // Mantener el pool pequeño: cada instancia serverless de Vercel
    // es efímera y puede coexistir con muchas otras.
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
  });

  return pool;
}

/** Azúcar sintáctico para SELECTs/INSERTs puntuales con parámetros. */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const db = getDB();
  const result = await db.query<T>(text, params);
  return result.rows;
}

/** Igual que query() pero devuelve solo la primera fila (o null). */
export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}
