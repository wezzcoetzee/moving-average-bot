<!-- GENERATED — Do not edit manually. Regenerate from `prisma/schema.prisma`. -->

# Database Schema

Generated from `prisma/schema.prisma`.

## Enums

### Strategy
- `SINGLE_SMA` — single moving-average crossover (price vs one SMA)
- `SMA_CROSSOVER` — fast/slow SMA crossover

### PositionType
- `LONG`
- `SHORT`

### TradeStatus
- `OPEN`
- `CLOSED`
- `CANCELLED`

## Models

### Bot
Table: `bots`

| Field | Type | Constraints |
|-------|------|-------------|
| id | String | PK, cuid |
| name | String | varchar(100) |
| encryptedKey | String | text, mapped `encrypted_key` |
| isEnabled | Boolean | default: false |
| maxLeverage | Float | default: 5 |
| lastRunAt | DateTime? | |
| discordWebhookUrl | String? | text, mapped `discord_webhook_url` |
| discordNotifyOnRun | Boolean | default: true |
| createdAt | DateTime | default: now() |
| updatedAt | DateTime | auto-updated |

**Relations**: has many `Currency`, has many `WalletSnapshot`

Notifications are per-bot via a Discord webhook URL (no global notification settings).

### GlobalSettings
Table: `global_settings`

| Field | Type | Constraints |
|-------|------|-------------|
| id | String | PK, cuid |
| createdAt | DateTime | default: now() |
| updatedAt | DateTime | auto-updated |

Singleton — only one row expected. Currently holds no configuration fields (notification settings moved to `Bot.discordWebhookUrl`).

### Currency
Table: `currencies`

| Field | Type | Constraints |
|-------|------|-------------|
| id | String | PK, cuid |
| botId | String | FK → Bot (cascade delete) |
| symbol | String | varchar(10) |
| name | String | varchar(50) |
| strategy | Strategy | default: SINGLE_SMA |
| strategyConfig | Json | strategy parameters (see below) |
| longLeverage | Float | default: 1 |
| shortLeverage | Float | default: 1 |
| marginAllocation | Float | default: 100 |
| isActive | Boolean | default: true |
| atrTrailingEnabled | Boolean | default: false |
| atrPeriod | Int? | |
| atrMultiplier | Float? | |
| atrClosePercent | Float? | |
| createdAt | DateTime | default: now() |
| updatedAt | DateTime | auto-updated |

**Relations**: belongs to `Bot`, has many `Trade`, has many `PositionSnapshot`
**Unique**: `[botId, symbol]`
**Indexes**: `botId`, `isActive`, `symbol`

`strategyConfig` shape depends on `strategy` (see `lib/strategies/types.ts`):
- `SINGLE_SMA` → `{ period: number }`
- `SMA_CROSSOVER` → `{ fastPeriod: number, slowPeriod: number }`

### Trade
Table: `trades`

| Field | Type | Constraints |
|-------|------|-------------|
| id | String | PK, cuid |
| currencyId | String | FK → Currency (cascade delete) |
| type | PositionType | |
| status | TradeStatus | default: OPEN |
| entryPrice | Float | |
| exitPrice | Float? | |
| movingAverageData | Json | mapped `moving_average_data` |
| leverage | Float | default: 1 |
| profitPercent | Float? | |
| profitUsd | Float? | |
| walletBalance | Float | |
| closingBalance | Float? | |
| quantity | Float | |
| remainingQuantity | Float? | |
| openedAt | DateTime | default: now() |
| closedAt | DateTime? | |
| hyperliquidTxId | String? | |
| extremePrice | Float? | ATR: most favorable price |
| atrStopPrice | Float? | ATR: current stop level |
| atrStopOrderId | String? | ATR: exchange order ID |
| atrStopTriggered | Boolean | default: false |

**Relations**: belongs to `Currency`, has many `PartialClose`
**Indexes**: `currencyId`, `[status, currencyId]`, `openedAt`

`movingAverageData` shape depends on the currency's strategy: `{ value }` for `SINGLE_SMA`, `{ fast, slow }` for `SMA_CROSSOVER`.

### PartialClose
Table: `partial_closes`

| Field | Type | Constraints |
|-------|------|-------------|
| id | String | PK, cuid |
| tradeId | String | FK → Trade (cascade delete) |
| quantity | Float | |
| exitPrice | Float | |
| profitPercent | Float? | |
| profitUsd | Float? | |
| closedAt | DateTime | default: now() |
| isAtrStop | Boolean | default: false |

**Relations**: belongs to `Trade`
**Indexes**: `tradeId`

### WalletSnapshot
Table: `wallet_snapshots`

| Field | Type | Constraints |
|-------|------|-------------|
| id | String | PK, cuid |
| botId | String | FK → Bot (cascade delete) |
| balance | Float | |
| timestamp | DateTime | default: now() |

**Relations**: belongs to `Bot`
**Indexes**: `[botId, timestamp]`, `timestamp`

### PositionSnapshot
Table: `position_snapshots`

| Field | Type | Constraints |
|-------|------|-------------|
| id | String | PK, cuid |
| currencyId | String | FK → Currency (cascade delete) |
| positionType | PositionType? | |
| currentPrice | Float | |
| entryPrice | Float? | |
| movingAverageData | Json | mapped `moving_average_data` |
| unrealizedPnlUsd | Float | default: 0 |
| unrealizedPnlPct | Float | default: 0 |
| cumulativePnlUsd | Float | default: 0 |
| cumulativePnlPct | Float | default: 0 |
| walletBalance | Float | |
| positionSize | Float | default: 0 |
| positionValue | Float | default: 0 |
| timestamp | DateTime | default: now() |

**Relations**: belongs to `Currency`
**Indexes**: `currencyId`, `timestamp`

## Relationships diagram

```mermaid
erDiagram
    Bot ||--o{ Currency : owns
    Bot ||--o{ WalletSnapshot : records
    Currency ||--o{ Trade : opens
    Currency ||--o{ PositionSnapshot : records
    Trade ||--o{ PartialClose : "closed in parts"
    Bot {
        string id PK
        string name
        string encryptedKey
        boolean isEnabled
        float maxLeverage
        string discordWebhookUrl
    }
    Currency {
        string id PK
        string botId FK
        string symbol
        enum strategy
        json strategyConfig
    }
    Trade {
        string id PK
        string currencyId FK
        enum type
        enum status
        json movingAverageData
    }
    PartialClose {
        string id PK
        string tradeId FK
        float quantity
    }
    WalletSnapshot {
        string id PK
        string botId FK
        float balance
    }
    PositionSnapshot {
        string id PK
        string currencyId FK
        json movingAverageData
    }
```

`GlobalSettings` is a standalone singleton with no relations.
