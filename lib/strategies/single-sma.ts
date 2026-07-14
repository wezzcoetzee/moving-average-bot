import { calculateSMA } from "../hyperliquid";
import type { SingleSmaConfig, StrategySignal } from "./types";

export function singleSmaStrategy(
  config: SingleSmaConfig,
  historicalPrices: number[]
): StrategySignal {
  const previousDayClose = historicalPrices[historicalPrices.length - 2];
  const movingAverage = calculateSMA(historicalPrices.slice(0, -1));

  const shouldBeLong = previousDayClose > movingAverage;

  return {
    type: shouldBeLong ? "LONG" : "SHORT",
    movingAverageData: { value: movingAverage },
  };
}
