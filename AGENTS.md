# AGENTS.md

See [CLAUDE.md](CLAUDE.md) for project-level instructions.

## Agent Roles

### Coding Agent

- **Scope**: All application code — API routes, lib modules, components, hooks, database schema
- **Context**: [ARCHITECTURE.md](./ARCHITECTURE.md), [FRONTEND.md](docs/FRONTEND.md), [QUALITY_SCORE.md](docs/QUALITY_SCORE.md)
- **Boundaries**: Never modify encryption logic without explicit approval. Never commit `.env` or private keys.
- **Conventions**: Import prisma from `@/lib/db`. Import credentials via `getCredentialsFromBot()`. All queries scoped by `botId`.

### Trading / Crypto Agent

- **Scope**: Trading logic, Hyperliquid integration, ATR trailing stops, position management
- **Context**: [ARCHITECTURE.md](./ARCHITECTURE.md), [design-docs/atr-trailing-stops.md](docs/design-docs/atr-trailing-stops.md), [PRODUCT_SENSE.md](docs/PRODUCT_SENSE.md)
- **Boundaries**: Never execute trades in production without explicit confirmation. Testnet flag must be respected.
- **Key files**: `lib/trading-bot.ts`, `lib/hyperliquid.ts`, `lib/atr-trailing-stop.ts`, `lib/position-management.ts`

### Planning Agent

- **Scope**: Feature design, PRDs, architecture decisions
- **Context**: [PRODUCT_SENSE.md](docs/PRODUCT_SENSE.md), [PLANS.md](docs/PLANS.md), [design-docs/](docs/design-docs/index.md)
- **Boundaries**: Plans go in `docs/exec-plans/`. Feature specs go in `docs/product-specs/`.

### Review Agent

- **Scope**: Code review, quality checks, security audit
- **Context**: [SECURITY.md](docs/SECURITY.md), [QUALITY_SCORE.md](docs/QUALITY_SCORE.md), [RELIABILITY.md](docs/RELIABILITY.md)
- **Boundaries**: Flag any `as any`, `@ts-ignore`, or unencrypted key handling immediately.

## Handoff Protocol

1. Planning agent produces a spec or exec plan
2. Coding/trading agent implements against the spec
3. Review agent validates before merge
4. All agents reference `docs/` for architectural context — never duplicate information already documented there

## Documentation Map

| Document | Purpose |
|----------|---------|
| [ARCHITECTURE.md](./ARCHITECTURE.md) | System overview, tech stack, data flow |
| [FRONTEND.md](docs/FRONTEND.md) | UI stack, routing, component conventions |
| [DESIGN.md](docs/DESIGN.md) | Visual design system, fonts, theme |
| [SECURITY.md](docs/SECURITY.md) | Encryption, auth model, threat surface |
| [RELIABILITY.md](docs/RELIABILITY.md) | Logging, metrics, notifications, deployment |
| [PRODUCT_SENSE.md](docs/PRODUCT_SENSE.md) | Product vision, strategy rationale |
| [PLANS.md](docs/PLANS.md) | Roadmap and future work |
| [QUALITY_SCORE.md](docs/QUALITY_SCORE.md) | Code quality standards |
| [db-schema.md](docs/generated/db-schema.md) | Generated database schema reference |
