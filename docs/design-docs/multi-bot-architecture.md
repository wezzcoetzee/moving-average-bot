# Multi-Bot Architecture

## Context

The application originally supported a single trading bot with one private key configured via environment variable. As the need for running multiple strategies in parallel emerged, the architecture was migrated to support multiple independent bots.

## Decision

Each bot is a first-class entity in the database with its own:
- Encrypted private key (`Bot.encryptedKey`)
- Name and enabled state
- Max leverage setting
- Set of currencies with independent configurations
- Wallet snapshots

## Schema Changes

- Added `Bot` model as the root entity
- Added `botId` foreign key to `Currency` and `WalletSnapshot`
- Unique constraint on `[botId, symbol]` for currencies
- Cascade deletes from Bot to all child records

## Migration Path

`prisma/seed-migration.ts` handles migrating from the single-bot model:
1. Reads `HYPERLIQUID_PRIVATE_KEY` from environment
2. Creates a Bot record with the encrypted key
3. Associates existing currencies and snapshots with the new bot

## Implications

- All database queries must be scoped by `botId`
- API routes are nested under `/api/bots/[botId]/`
- Credentials are derived per-bot via `getCredentialsFromBot()`
- The cron job iterates all enabled bots via `runAllEnabledBots()`
