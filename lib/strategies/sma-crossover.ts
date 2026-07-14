import { calculateSMA } from "../hyperliquid";
import type { SmaCrossoverConfig, StrategySignal } from "./types";

export function smaCrossoverStrategy(
  config: SmaCrossoverConfig,
  historicalPrices: number[]
): StrategySignal {
  const pricesExcludingToday = historicalPrices.slice(0, -1);

  const fastPrices = pricesExcludingToday.slice(-config.fastPeriod);
  const fastSma = calculateSMA(fastPrices);
  const slowSma = calculateSMA(pricesExcludingToday);

  const shouldBeLong = fastSma > slowSma;

  return {
    type: shouldBeLong ? "LONG" : "SHORT",
    movingAverageData: { fast: fastSma, slow: slowSma },
  };
}
