import type { PositionType } from "../trading-types";

export const STRATEGY = {
  SINGLE_SMA: "SINGLE_SMA",
  SMA_CROSSOVER: "SMA_CROSSOVER",
} as const;

export type Strategy = (typeof STRATEGY)[keyof typeof STRATEGY];

export interface SingleSmaConfig {
  period: number;
}

export interface SmaCrossoverConfig {
  fastPeriod: number;
  slowPeriod: number;
}

export type StrategyConfig = SingleSmaConfig | SmaCrossoverConfig;

export interface StrategySignal {
  type: PositionType;
  movingAverageData: Record<string, number>;
}

export interface SingleSmaMovingAverageData {
  value: number;
}

export interface SmaCrossoverMovingAverageData {
  fast: number;
  slow: number;
}

export type MovingAverageData =
  | SingleSmaMovingAverageData
  | SmaCrossoverMovingAverageData;

export function isSingleSmaConfig(
  config: StrategyConfig
): config is SingleSmaConfig {
  return "period" in config;
}

export function isSmaCrossoverConfig(
  config: StrategyConfig
): config is SmaCrossoverConfig {
  return "fastPeriod" in config && "slowPeriod" in config;
}
