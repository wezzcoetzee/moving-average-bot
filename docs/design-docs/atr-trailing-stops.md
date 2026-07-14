# ATR Trailing Stops

## Context

The base moving average strategy only changes direction on MA crossovers. Between crossovers, a winning position can give back significant unrealized profit during pullbacks. ATR trailing stops add dynamic exit points that protect accumulated gains.

## How It Works

1. **ATR Calculation**: Compute Average True Range over `atrPeriod` candles for the currency
2. **Stop Distance**: `ATR × atrMultiplier` defines how far the stop trails behind the extreme price
3. **Trailing**: As price moves favorably, `extremePrice` updates and the stop ratchets tighter
4. **Trigger**: When price crosses the stop level, a partial close executes
5. **Partial Close**: Closes `atrClosePercent` of the position, records a `PartialClose` entry
6. **Reset**: After partial close, the stop resets and continues trailing with the remaining position
7. **Exchange Order**: A stop-loss order is placed on Hyperliquid and updated as the stop moves

## Configuration (per Currency)

| Field | Type | Description |
|-------|------|-------------|
| `atrTrailingEnabled` | Boolean | Enable/disable for this currency |
| `atrPeriod` | Int | Number of candles for ATR calculation |
| `atrMultiplier` | Float | Multiplier applied to ATR for stop distance |
| `atrClosePercent` | Float | Percentage of position to close on trigger (0-100) |

## Trade Fields

| Field | Description |
|-------|-------------|
| `extremePrice` | Most favorable price seen since position opened |
| `atrStopPrice` | Current trailing stop price |
| `atrStopOrderId` | Hyperliquid order ID for the stop-loss |
| `atrStopTriggered` | Whether the stop has been triggered |

## Key Files

- `lib/atr-trailing-stop.ts` — core ATR trailing stop logic
- `lib/position-management.ts` — position open/close operations
