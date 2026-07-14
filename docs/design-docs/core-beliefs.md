# Core Beliefs

## Simplicity Over Sophistication

Moving average crossover is one of the simplest trend-following strategies. This is intentional. The system's value is in disciplined, automated execution — not complex signal generation.

## Single User, No Auth

This is a personal tool, not a SaaS product. Adding authentication would increase complexity without providing value. The application runs on a private server and is not exposed publicly.

## Daily Execution

Trading on the daily timeframe filters out intraday noise. One execution per day at midnight UTC provides consistency and predictability. The system is not designed for intraday or high-frequency strategies.

## Per-Currency Configuration

Different assets have different characteristics. BTC and a small-cap altcoin require different MA periods, leverage, and position sizes. Per-currency configuration allows tuning each instrument independently.

## Partial Closes Over Full Exits

ATR trailing stops partially close positions rather than fully exiting. This locks in profits while maintaining exposure to continued favorable moves. The remaining position continues trailing.

## Encrypted Keys at Rest

Even on a personal server, private keys should never be stored in plaintext. AES-256-GCM encryption with a separate environment variable key ensures defense in depth.
