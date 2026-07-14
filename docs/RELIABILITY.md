# Reliability

## Logging

Structured logger in `lib/logger.ts` with configurable levels:

- **Levels**: DEBUG, INFO, WARN, ERROR, SILENT
- **Config**: `LOG_LEVEL` env var (default: INFO), `ENABLE_LOGS` master switch
- **Pattern**: All trading operations log entry/exit with context (botId, symbol, prices)

## Metrics

Prometheus metrics exposed via `lib/metrics.ts` and `/api/metrics` endpoint:

- Trading execution counters
- Position open/close events
- Error counts by type
- Wallet balance gauges

Consumable by any Prometheus-compatible monitoring stack.

## Notifications

Discord webhook integration via `lib/discord.ts`:

- Configurable per-bot via `Bot.discordWebhookUrl`
- Notifications on bot run completion
- Trade open/close events
- Error alerts

## Deployment

Docker Compose with two containers:

| Container | Role |
|-----------|------|
| `app` | Next.js server (port 3002) |
| `cron` | Runs `scripts/cron.ts` on schedule |

PostgreSQL as external service or Docker container.

## Error Handling

- Trading bot catches per-currency errors and continues with remaining currencies
- Failed position operations are logged but don't halt the bot run
- Discord notifications include error context when operations fail
- Database operations use Prisma's built-in retry logic
