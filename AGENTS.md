# AGENTS.md

See [CLAUDE.md](CLAUDE.md) for project-level instructions.

## Agent Roles

### Coding Agent

- **Scope**: All application code — API routes, lib modules, components, hooks, database schema
- **Boundaries**: Never modify encryption logic without explicit approval. Never commit `.env` or private keys.
- **Conventions**: Import prisma from `@/lib/db`. Import credentials via `getCredentialsFromBot()`. All queries scoped by `botId`.

### Trading / Crypto Agent

- **Scope**: Trading logic, Hyperliquid integration, ATR trailing stops, position management
- **Boundaries**: Never execute trades in production without explicit confirmation. Testnet flag must be respected.
- **Key files**: `lib/trading-bot.ts`, `lib/hyperliquid.ts`, `lib/atr-trailing-stop.ts`, `lib/position-management.ts`

### Planning Agent

- **Scope**: Feature design, PRDs, architecture decisions

### Review Agent

- **Scope**: Code review, quality checks, security audit
- **Boundaries**: Flag any `as any`, `@ts-ignore`, or unencrypted key handling immediately.

## Handoff Protocol

1. Planning agent produces a spec or exec plan
2. Coding/trading agent implements against the spec
3. Review agent validates before merge
