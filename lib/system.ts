// ═══════════════════════════════════════════════════════════════
// FakeStyle | lib/system.ts
// Reemplaza getSystemConfig() / saveSystemConfig() de api/config.php
// ═══════════════════════════════════════════════════════════════
import type { Pool } from 'pg';

export async function getSystemConfig(db: Pool): Promise<Record<string, any>> {
  const { rows } = await db.query(
    "SELECT config_value FROM fs_system WHERE config_key = 'main' LIMIT 1"
  );
  if (!rows[0]) return {};
  try {
    return JSON.parse(rows[0].config_value) ?? {};
  } catch {
    return {};
  }
}

export async function saveSystemConfig(db: Pool, config: Record<string, any>): Promise<void> {
  const val = JSON.stringify(config);
  await db.query(
    `INSERT INTO fs_system (config_key, config_value) VALUES ('main', $1)
     ON CONFLICT (config_key) DO UPDATE SET config_value = EXCLUDED.config_value`,
    [val]
  );
}
