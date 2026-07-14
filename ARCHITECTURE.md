# Architecture

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript (strict) |
| Database | PostgreSQL |
| ORM | Prisma 7 (custom output: `generated/prisma/`) |
| Exchange | Hyperliquid (via `@nktkas/hyperliquid`) |
| UI | React 19, ShadCN, Radix UI, Tailwind 4 |
| Charts | Recharts |
| Testing | Vitest |
| Metrics | Prometheus (`prom-client`) |
| Notifications | Discord webhooks (per-bot) |
| Deployment | Docker Compose |

## Directory Structure

```
app/
  (app)/              # Route group with sidebar layout
    bots/[botId]/     # Bot-specific pages
    settings/         # Global settings
  api/                # API routes (no auth)
    bots/[botId]/     # Bot-scoped endpoints
    cron/             # Authenticated cron endpoint
    settings/         # Global settings API
components/           # Shared React components
  ui/                 # ShadCN primitives
hooks/                # Custom React hooks
lib/                  # Core business logic
  trading-bot.ts      # Bot execution engine
  strategies/         # Pluggable signal strategies (single SMA, SMA crossover)
  hyperliquid.ts      # Exchange integration
  atr-trailing-stop.ts # ATR stop logic
  encryption.ts       # AES-256-GCM key encryption
  db.ts               # Prisma client singleton
  metrics.ts          # Prometheus metrics
  discord.ts          # Discord webhook notification client
  logger.ts           # Structured logging
prisma/
  schema.prisma       # Database schema
generated/prisma/     # Generated Prisma client
scripts/
  cron.ts             # Local cron runner
```

## Key Architectural Decisions

### Multi-Bot Model
Each bot is an independent trading entity with its own encrypted private key, currency configuration, and wallet snapshots. All database queries are scoped by `botId`. See [multi-bot-architecture.md](docs/design-docs/multi-bot-architecture.md).

### Pluggable Strategies
Each currency selects a `strategy` (`SINGLE_SMA` or `SMA_CROSSOVER`) with a JSON `strategyConfig`. Signal resolution is dispatched through `lib/strategies/` (`resolve-signal.ts`), keeping the trading engine strategy-agnostic. See [design-docs/](docs/design-docs/index.md).

### No Authentication
Single-user application for personal use. No login, sessions, or API keys. The only protected endpoint is `/api/cron` (via `CRON_SECRET` bearer token).

### Cross Margin with Per-Currency Leverage
All positions use cross margin mode. Leverage is configured per-currency (`longLeverage`/`shortLeverage`), with a bot-level `maxLeverage` ceiling (default 5).

### Prisma Custom Output
Prisma client generates to `generated/prisma/` instead of `node_modules/@prisma/client`. Always import via `@/lib/db`.

### Hyperliquid Access
All Hyperliquid access goes through the `@nktkas/hyperliquid` SDK — there is no intermediate proxy. Reads use `InfoClient` (`allMids` for prices, `candleSnapshot` for daily candles, `clearinghouseState` for balances and positions, `meta`, `openOrders`); writes use `ExchangeClient` (order placement, leverage updates). Live prices in the browser use `SubscriptionClient` over `WebSocketTransport` (`allMids` subscription), which reconnects on its own.

Mainnet vs testnet is selected by `HYPERLIQUID_TESTNET` server-side and `NEXT_PUBLIC_HYPERLIQUID_TESTNET` in the browser; the SDK derives the endpoints from that flag.

### Encrypted Key Storage
Private keys are encrypted at rest with AES-256-GCM. Decrypted only at runtime via `getCredentialsFromBot()`.

## Trading Cycle Data Flow

```mermaid
sequenceDiagram
    actor Cron
    participant API as /api/cron
    participant Engine as runAllEnabledBots()
    participant HL as Hyperliquid
    participant DB as PostgreSQL
    participant Discord
    Cron->>API: POST (bearer auth, midnight UTC)
    API->>Engine: run
    loop each enabled bot
        Engine->>Engine: getCredentialsFromBot() [decrypt key]
        loop each active currency
            Engine->>HL: fetch price + candles
            Engine->>Engine: resolve signal (strategy) → LONG/SHORT
            Engine->>HL: close opposite position (if any)
            Engine->>HL: open position (leverage × marginAllocation)
            Engine->>DB: record trade
            Engine->>HL: update/place ATR stop (if enabled)
        end
        Engine->>DB: snapshot wallet balance
        Engine->>Discord: notify (if webhook configured)
    end
```

## Deployment

Production runs via Docker Compose with two containers:
1. **app**: Next.js server on port 3002
2. **cron**: Runs `scripts/cron.ts`, hits `/api/cron` at midnight UTC

PostgreSQL runs as a separate service or external database.
