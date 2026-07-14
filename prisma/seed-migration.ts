import { Pool } from "pg";
import { randomUUID } from "crypto";
import { encrypt } from "../lib/encryption";

interface OldBotSettings {
  is_enabled: boolean;
  max_leverage: number;
  last_run_at: Date | null;
}

async function main() {
  const privateKey = process.env.HYPERLIQUID_PRIVATE_KEY;
  if (!privateKey) {
    throw new Error("HYPERLIQUID_PRIVATE_KEY is required for seed migration");
  }
  if (!process.env.ENCRYPTION_KEY) {
    throw new Error("ENCRYPTION_KEY is required for seed migration");
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(`
      CREATE TABLE IF NOT EXISTS bots (
        id TEXT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        encrypted_key TEXT NOT NULL,
        is_enabled BOOLEAN NOT NULL DEFAULT false,
        max_leverage DOUBLE PRECISION NOT NULL DEFAULT 5,
        last_run_at TIMESTAMP(3),
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log("Ensured bots table exists");

    await client.query(`
      CREATE TABLE IF NOT EXISTS global_settings (
        id TEXT PRIMARY KEY,
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log("Ensured global_settings table exists");

    await client.query(
      "ALTER TABLE currencies ADD COLUMN IF NOT EXISTS bot_id TEXT"
    );
    await client.query(
      "ALTER TABLE wallet_snapshots ADD COLUMN IF NOT EXISTS bot_id TEXT"
    );
    console.log("Ensured bot_id columns exist");

    let oldSettings: OldBotSettings | null = null;
    await client.query("SAVEPOINT read_old_settings");
    try {
      const result = await client.query("SELECT * FROM bot_settings LIMIT 1");
      oldSettings = (result.rows[0] as OldBotSettings) ?? null;
      await client.query("RELEASE SAVEPOINT read_old_settings");
      console.log("Read old bot_settings");
    } catch {
      await client.query("ROLLBACK TO SAVEPOINT read_old_settings");
      console.log("No bot_settings table found (already migrated?)");
    }

    const globalExists = await client.query(
      "SELECT id FROM global_settings LIMIT 1"
    );
    if (globalExists.rows.length === 0) {
      await client.query(
        `INSERT INTO global_settings (id, created_at, updated_at)
         VALUES ($1, NOW(), NOW())`,
        [
          randomUUID(),
        ]
      );
      console.log("Created GlobalSettings row");
    } else {
      console.log("GlobalSettings already exists, skipping");
    }

    const botExists = await client.query("SELECT id FROM bots LIMIT 1");
    let botId: string;
    if (botExists.rows.length === 0) {
      botId = randomUUID();
      const encryptedKey = encrypt(privateKey);
      await client.query(
        `INSERT INTO bots (id, name, encrypted_key, is_enabled, max_leverage, last_run_at, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`,
        [
          botId,
          "Default Bot",
          encryptedKey,
          oldSettings?.is_enabled ?? false,
          oldSettings?.max_leverage ?? 5,
          oldSettings?.last_run_at ?? null,
        ]
      );
      console.log(`Created Default Bot: ${botId}`);
    } else {
      botId = botExists.rows[0].id;
      console.log(`Bot already exists: ${botId}, skipping`);
    }

    const currResult = await client.query(
      "UPDATE currencies SET bot_id = $1 WHERE bot_id IS NULL",
      [botId]
    );
    console.log(`Backfilled ${currResult.rowCount} currencies`);

    const walletResult = await client.query(
      "UPDATE wallet_snapshots SET bot_id = $1 WHERE bot_id IS NULL",
      [botId]
    );
    console.log(`Backfilled ${walletResult.rowCount} wallet snapshots`);

    await client.query(
      "ALTER TABLE currencies ALTER COLUMN bot_id SET NOT NULL"
    );
    await client.query(
      "ALTER TABLE wallet_snapshots ALTER COLUMN bot_id SET NOT NULL"
    );
    console.log("Set bot_id columns to NOT NULL");

    await client.query(
      "ALTER TABLE currencies DROP CONSTRAINT IF EXISTS currencies_symbol_key"
    );
    console.log("Dropped currencies_symbol_key (if existed)");

    await client.query(`
      DO $$ BEGIN
        ALTER TABLE currencies ADD CONSTRAINT currencies_bot_id_fkey
          FOREIGN KEY (bot_id) REFERENCES bots(id) ON DELETE CASCADE ON UPDATE CASCADE;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await client.query(`
      DO $$ BEGIN
        ALTER TABLE wallet_snapshots ADD CONSTRAINT wallet_snapshots_bot_id_fkey
          FOREIGN KEY (bot_id) REFERENCES bots(id) ON DELETE CASCADE ON UPDATE CASCADE;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    console.log("Ensured foreign key constraints");

    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS currencies_bot_id_symbol_key
        ON currencies(bot_id, symbol)
    `);
    await client.query(
      "CREATE INDEX IF NOT EXISTS currencies_bot_id_idx ON currencies(bot_id)"
    );
    await client.query(`
      CREATE INDEX IF NOT EXISTS wallet_snapshots_bot_id_timestamp_idx
        ON wallet_snapshots(bot_id, timestamp)
    `);
    console.log("Ensured indexes");

    await client.query("DROP TABLE IF EXISTS bot_settings CASCADE");
    console.log("Dropped bot_settings (if existed)");

    await client.query("COMMIT");
    console.log("Seed migration complete");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Seed migration failed:", err);
  process.exit(1);
});
