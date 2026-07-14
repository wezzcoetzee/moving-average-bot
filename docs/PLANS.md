# Plans

## Current State

Stable. Core trading loop, multi-bot architecture, ATR trailing stops, and partial closes are all implemented and running.

## Future Work

### Take Profit
Add configurable take-profit levels per currency, complementing ATR trailing stops for exit management.

### ATR Trailing Stop Loss Enhancements
Further refinements to the trailing stop behaviour — see [design-docs/atr-trailing-stops.md](design-docs/atr-trailing-stops.md).

## Completed Milestones

- Single-bot to multi-bot migration
- ATR trailing stop implementation with partial closes
- Prometheus metrics and Discord notifications
- Docker deployment with cron container
- Per-currency leverage and margin allocation
