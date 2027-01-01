import { db } from "./db";
import { getPosition, type UserCredentials } from "./hyperliquid";
import { resolveSignal, validateStrategyConfig, type Strategy, type StrategyConfig } from "./strategies";
import type { PriceDataMap, PositionType, SignalCacheMap } from "./trading-types";
import { positionUnrealizedPnlUsd, positionSizeCoins } from "./metrics";

export async function recordPositionSnapshots(
  currencies: Array<{
    id: string;
    botId: string;
    symbol: string;
    name: string;
    strategy: string;
    strategyConfig: unknown;
    longLeverage: number;
    shortLeverage: number;
    marginAllocation: number;
  }>,
  walletBalance: number,
  credentials: UserCredentials,
  priceData: PriceDataMap,
  signalCache?: SignalCacheMap
): Promise<void> {
  const botId = currencies[0]?.botId;
  const [positions, closedTrades] = await Promise.all([
    Promise.all(currencies.map((c) => getPosition(c.symbol, credentials).catch(() => null))),
    db.orm.public.Trade
      .where({ status: "CLOSED" })
      .with((q) => botId && q.where((t) => t.currency.some({ botId })))
      .select("currencyId", "profitUsd", "profitPercent")
      .all(),
  ]);

  const positionMap = new Map(currencies.map((c, i) => [c.symbol, positions[i]]));

  type PnlStats = { realizedUsd: number; realizedPct: number };
  const pnlStatsMap = new Map<string, PnlStats>();
  for (const trade of closedTrades) {
    const stats = pnlStatsMap.get(trade.currencyId) ?? { realizedUsd: 0, realizedPct: 0 };
    stats.realizedUsd += trade.profitUsd ?? 0;
    stats.realizedPct += trade.profitPercent ?? 0;
    pnlStatsMap.set(trade.currencyId, stats);
  }

  const snapshotData = currencies
    .map((currency) => {
      const data = priceData.get(currency.symbol);
      if (!data) return null;

      const { currentPrice, historicalPrices } = data;
      const position = positionMap.get(currency.symbol);
      const pnlStats = pnlStatsMap.get(currency.id) ?? { realizedUsd: 0, realizedPct: 0 };

      let movingAverageData: Record<string, number> = {};
      const cached = signalCache?.get(currency.symbol);
      if (cached?.ok) {
        movingAverageData = cached.signal.movingAverageData;
      } else if (!signalCache) {
        const validation = validateStrategyConfig(currency.strategy as Strategy, currency.strategyConfig);
        if (validation.valid && historicalPrices.length > 0) {
          try {
            const signal = resolveSignal(currency.strategy as Strategy, validation.config as StrategyConfig, historicalPrices);
            movingAverageData = signal.movingAverageData;
          } catch {}
        }
      }

      let unrealizedPnlUsd = 0;
      let unrealizedPnlPct = 0;
      let positionType: PositionType | null = null;
      let entryPrice: number | null = null;
      let positionSize = 0;
      let positionValue = 0;

      if (position && parseFloat(position.szi) !== 0) {
        positionSize = Math.abs(parseFloat(position.szi));
        positionValue = parseFloat(position.positionValue);
        unrealizedPnlUsd = parseFloat(position.unrealizedPnl);
        entryPrice = parseFloat(position.entryPx);
        positionType = parseFloat(position.szi) > 0 ? "LONG" : "SHORT";

        if (entryPrice > 0) {
          unrealizedPnlPct =
            positionType === "LONG"
              ? ((currentPrice - entryPrice) / entryPrice) * 100
              : ((entryPrice - currentPrice) / entryPrice) * 100;
        }
      }

      return {
        currencyId: currency.id,
        positionType,
        currentPrice,
        entryPrice,
        movingAverageData,
        unrealizedPnlUsd,
        unrealizedPnlPct,
        cumulativePnlUsd: pnlStats.realizedUsd + unrealizedPnlUsd,
        cumulativePnlPct: pnlStats.realizedPct + unrealizedPnlPct,
        walletBalance,
        positionSize,
        positionValue,
      };
    })
    .filter((s): s is NonNullable<typeof s> => s !== null);

  for (const snapshot of snapshotData) {
    const currency = currencies.find(c => c.id === snapshot.currencyId);
    if (currency) {
      positionUnrealizedPnlUsd.set({ symbol: currency.symbol }, snapshot.unrealizedPnlUsd);
      positionSizeCoins.set({ symbol: currency.symbol }, snapshot.positionSize);
    }
  }

  if (snapshotData.length > 0) {
    await db.orm.public.PositionSnapshot.createAndCount(snapshotData);
  }
}
