-- Migration: Remove multi-user support
-- IMPORTANT: Run this BEFORE `npm run db:push` to avoid cascade deletes

-- Step 1: Drop FK constraints from data tables
ALTER TABLE currencies DROP CONSTRAINT IF EXISTS currencies_user_id_fkey;
ALTER TABLE trades DROP CONSTRAINT IF EXISTS trades_user_id_fkey;
ALTER TABLE wallet_snapshots DROP CONSTRAINT IF EXISTS wallet_snapshots_user_id_fkey;
ALTER TABLE position_snapshots DROP CONSTRAINT IF EXISTS position_snapshots_user_id_fkey;
ALTER TABLE bot_settings DROP CONSTRAINT IF EXISTS bot_settings_user_id_fkey;

-- Step 2: Drop user_id columns
ALTER TABLE currencies DROP COLUMN IF EXISTS user_id;
ALTER TABLE trades DROP COLUMN IF EXISTS user_id;
ALTER TABLE wallet_snapshots DROP COLUMN IF EXISTS user_id;
ALTER TABLE position_snapshots DROP COLUMN IF EXISTS user_id;
ALTER TABLE bot_settings DROP COLUMN IF EXISTS user_id;

-- Step 3: Drop auth tables (safe now, no FKs pointing to them)
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS magic_links;
DROP TABLE IF EXISTS api_keys;
DROP TABLE IF EXISTS users;

-- Step 4: Add max_leverage to bot_settings
ALTER TABLE bot_settings ADD COLUMN IF NOT EXISTS max_leverage FLOAT DEFAULT 5;

-- Step 5: Update unique constraint on currencies (symbol only, not userId+symbol)
-- Drop old composite unique if exists, add new one
ALTER TABLE currencies DROP CONSTRAINT IF EXISTS currencies_user_id_symbol_key;
ALTER TABLE currencies ADD CONSTRAINT currencies_symbol_key UNIQUE (symbol);
