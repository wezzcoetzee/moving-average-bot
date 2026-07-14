-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "PositionType" AS ENUM ('LONG', 'SHORT');

-- CreateEnum
CREATE TYPE "TradeStatus" AS ENUM ('OPEN', 'CLOSED', 'CANCELLED');

-- CreateTable
CREATE TABLE "bots" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "encrypted_key" TEXT NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "max_leverage" DOUBLE PRECISION NOT NULL DEFAULT 5,
    "last_run_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "discord_webhook_url" TEXT,
    "discord_notify_on_run" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "global_settings" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "global_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "currencies" (
    "id" TEXT NOT NULL,
    "bot_id" TEXT NOT NULL,
    "symbol" VARCHAR(10) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "moving_average" INTEGER NOT NULL,
    "long_leverage" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "short_leverage" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "margin_allocation" DOUBLE PRECISION NOT NULL DEFAULT 100,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "atr_trailing_enabled" BOOLEAN NOT NULL DEFAULT false,
    "atr_period" INTEGER,
    "atr_multiplier" DOUBLE PRECISION,
    "atr_close_percent" DOUBLE PRECISION,

    CONSTRAINT "currencies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trades" (
    "id" TEXT NOT NULL,
    "currency_id" TEXT NOT NULL,
    "type" "PositionType" NOT NULL,
    "status" "TradeStatus" NOT NULL DEFAULT 'OPEN',
    "entry_price" DOUBLE PRECISION NOT NULL,
    "exit_price" DOUBLE PRECISION,
    "moving_average" DOUBLE PRECISION NOT NULL,
    "leverage" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "profit_percent" DOUBLE PRECISION,
    "profit_usd" DOUBLE PRECISION,
    "wallet_balance" DOUBLE PRECISION NOT NULL,
    "closing_balance" DOUBLE PRECISION,
    "quantity" DOUBLE PRECISION NOT NULL,
    "remaining_quantity" DOUBLE PRECISION,
    "opened_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed_at" TIMESTAMP(3),
    "hyperliquidTxId" TEXT,
    "extreme_price" DOUBLE PRECISION,
    "atr_stop_price" DOUBLE PRECISION,
    "atr_stop_order_id" TEXT,
    "atr_stop_triggered" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "trades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partial_closes" (
    "id" TEXT NOT NULL,
    "trade_id" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "exit_price" DOUBLE PRECISION NOT NULL,
    "profit_percent" DOUBLE PRECISION,
    "profit_usd" DOUBLE PRECISION,
    "closed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_atr_stop" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "partial_closes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet_snapshots" (
    "id" TEXT NOT NULL,
    "bot_id" TEXT NOT NULL,
    "balance" DOUBLE PRECISION NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wallet_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "position_snapshots" (
    "id" TEXT NOT NULL,
    "currency_id" TEXT NOT NULL,
    "position_type" "PositionType",
    "current_price" DOUBLE PRECISION NOT NULL,
    "entry_price" DOUBLE PRECISION,
    "moving_average" DOUBLE PRECISION NOT NULL,
    "unrealized_pnl_usd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "unrealized_pnl_pct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cumulative_pnl_usd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cumulative_pnl_pct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "wallet_balance" DOUBLE PRECISION NOT NULL,
    "position_size" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "position_value" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "position_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "currencies_bot_id_idx" ON "currencies"("bot_id");

-- CreateIndex
CREATE INDEX "currencies_is_active_idx" ON "currencies"("is_active");

-- CreateIndex
CREATE INDEX "currencies_symbol_idx" ON "currencies"("symbol");

-- CreateIndex
CREATE UNIQUE INDEX "currencies_bot_id_symbol_key" ON "currencies"("bot_id", "symbol");

-- CreateIndex
CREATE INDEX "trades_currency_id_idx" ON "trades"("currency_id");

-- CreateIndex
CREATE INDEX "trades_status_idx" ON "trades"("status");

-- CreateIndex
CREATE INDEX "trades_opened_at_idx" ON "trades"("opened_at");

-- CreateIndex
CREATE INDEX "partial_closes_trade_id_idx" ON "partial_closes"("trade_id");

-- CreateIndex
CREATE INDEX "wallet_snapshots_bot_id_timestamp_idx" ON "wallet_snapshots"("bot_id", "timestamp");

-- CreateIndex
CREATE INDEX "wallet_snapshots_timestamp_idx" ON "wallet_snapshots"("timestamp");

-- CreateIndex
CREATE INDEX "position_snapshots_currency_id_idx" ON "position_snapshots"("currency_id");

-- CreateIndex
CREATE INDEX "position_snapshots_timestamp_idx" ON "position_snapshots"("timestamp");

-- AddForeignKey
ALTER TABLE "currencies" ADD CONSTRAINT "currencies_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "bots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trades" ADD CONSTRAINT "trades_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currencies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partial_closes" ADD CONSTRAINT "partial_closes_trade_id_fkey" FOREIGN KEY ("trade_id") REFERENCES "trades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wallet_snapshots" ADD CONSTRAINT "wallet_snapshots_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "bots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "position_snapshots" ADD CONSTRAINT "position_snapshots_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currencies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

