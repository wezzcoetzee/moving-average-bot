# Product Sense

## What This Is

A personal cryptocurrency trading bot that executes moving average crossover strategies on Hyperliquid. Built for a single user managing multiple trading strategies simultaneously.

## Why Moving Averages

Simple, mechanical strategy that removes emotional decision-making. Price above MA = long, price below MA = short. Executes daily at midnight UTC for consistency.

## Multi-Bot Architecture

Different strategies need different configurations. Each bot represents an independent trading strategy with its own:
- Private key / wallet
- Set of currencies with individual MA periods
- Leverage and margin settings
- Enable/disable toggle

This allows running conservative and aggressive strategies in parallel without interference.

## ATR Trailing Stops

Risk management layer on top of the base MA strategy. Trails a stop behind the position's extreme favorable price by ATR × multiplier. When hit, partially closes the position (configurable %) and resets. Protects profits while allowing winners to run.

## Per-Currency Configuration

Each currency within a bot has independent:
- Moving average period (e.g., 20-day, 50-day, 200-day)
- Long and short leverage
- Margin allocation in USD
- ATR trailing stop settings (optional)

This granularity allows tuning risk per-asset based on volatility and conviction.

## Daily Execution

Once-daily execution at midnight UTC. Not a high-frequency system. Designed for trend-following on daily timeframes where intraday noise is irrelevant.
