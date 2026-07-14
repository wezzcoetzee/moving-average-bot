import { Registry, Gauge, Counter, Histogram, collectDefaultMetrics } from "prom-client";

export const metricsRegistry = new Registry();

metricsRegistry.setDefaultLabels({ app: "moving-average-bot" });
collectDefaultMetrics({ register: metricsRegistry });

export const botRunTotal = new Counter({
  name: "bot_run_total",
  help: "Total bot run outcomes",
  labelNames: ["status", "bot"] as const,
  registers: [metricsRegistry],
});

export const botRunDuration = new Histogram({
  name: "bot_run_duration_seconds",
  help: "Bot execution time in seconds",
  registers: [metricsRegistry],
});

export const tradeOpenedTotal = new Counter({
  name: "trade_opened_total",
  help: "Total trades opened",
  labelNames: ["symbol", "direction"] as const,
  registers: [metricsRegistry],
});

export const tradeClosedTotal = new Counter({
  name: "trade_closed_total",
  help: "Total trades closed via MA signal",
  labelNames: ["symbol", "direction"] as const,
  registers: [metricsRegistry],
});

export const tradePartialCloseTotal = new Counter({
  name: "trade_partial_close_total",
  help: "Total partial closes (ATR + manual)",
  labelNames: ["symbol"] as const,
  registers: [metricsRegistry],
});

export const walletBalanceUsd = new Gauge({
  name: "wallet_balance_usd",
  help: "Latest wallet balance in USD",
  labelNames: ["bot"] as const,
  registers: [metricsRegistry],
});

export const positionUnrealizedPnlUsd = new Gauge({
  name: "position_unrealized_pnl_usd",
  help: "Per-position unrealized P&L in USD",
  labelNames: ["symbol"] as const,
  registers: [metricsRegistry],
});

export const positionSizeCoins = new Gauge({
  name: "position_size_coins",
  help: "Per-position size in coins",
  labelNames: ["symbol"] as const,
  registers: [metricsRegistry],
});

export const atrStopTriggeredTotal = new Counter({
  name: "atr_stop_triggered_total",
  help: "Total ATR stops that fired",
  labelNames: ["symbol"] as const,
  registers: [metricsRegistry],
});

export const priceFetchTotal = new Counter({
  name: "price_fetch_total",
  help: "Price fetch outcomes",
  labelNames: ["status"] as const,
  registers: [metricsRegistry],
});

export const hyperliquidApiErrorsTotal = new Counter({
  name: "hyperliquid_api_errors_total",
  help: "Hyperliquid API errors by operation",
  labelNames: ["operation"] as const,
  registers: [metricsRegistry],
});


export const orphanReconcileTotal = new Counter({
  name: "orphan_reconcile_total",
  help: "Total orphaned on-exchange positions that triggered a compensating close",
  labelNames: ["symbol"] as const,
  registers: [metricsRegistry],
});
