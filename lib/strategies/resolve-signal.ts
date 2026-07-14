import { singleSmaStrategy } from "./single-sma";
import { smaCrossoverStrategy } from "./sma-crossover";
import {
  type Strategy,
  type StrategyConfig,
  type StrategySignal,
  STRATEGY,
  isSingleSmaConfig,
  isSmaCrossoverConfig,
} from "./types";

export function resolveSignal(
  strategy: Strategy,
  config: StrategyConfig,
  historicalPrices: number[]
): StrategySignal {
  switch (strategy) {
    case STRATEGY.SINGLE_SMA:
      if (!isSingleSmaConfig(config)) {
        throw new Error("Invalid config for SINGLE_SMA strategy");
      }
      return singleSmaStrategy(config, historicalPrices);

    case STRATEGY.SMA_CROSSOVER:
      if (!isSmaCrossoverConfig(config)) {
        throw new Error("Invalid config for SMA_CROSSOVER strategy");
      }
      return smaCrossoverStrategy(config, historicalPrices);

    default:
      throw new Error(`Unknown strategy: ${strategy}`);
  }
}
