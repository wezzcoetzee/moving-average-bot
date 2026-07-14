import {
  type Strategy,
  type StrategyConfig,
  STRATEGY,
  isSingleSmaConfig,
  isSmaCrossoverConfig,
} from "./types";

export function validateStrategyConfig(
  strategy: Strategy,
  config: unknown
): { valid: true; config: StrategyConfig } | { valid: false; error: string } {
  if (!config || typeof config !== "object") {
    return { valid: false, error: "Strategy config is required" };
  }

  if (strategy === STRATEGY.SINGLE_SMA) {
    const c = config as Record<string, unknown>;
    if (typeof c.period !== "number" || c.period <= 0) {
      return { valid: false, error: "period must be a positive number" };
    }
    return { valid: true, config: { period: c.period } };
  }

  if (strategy === STRATEGY.SMA_CROSSOVER) {
    const c = config as Record<string, unknown>;
    if (typeof c.fastPeriod !== "number" || c.fastPeriod <= 0) {
      return { valid: false, error: "fastPeriod must be a positive number" };
    }
    if (typeof c.slowPeriod !== "number" || c.slowPeriod <= 0) {
      return { valid: false, error: "slowPeriod must be a positive number" };
    }
    if (c.fastPeriod >= c.slowPeriod) {
      return { valid: false, error: "fastPeriod must be less than slowPeriod" };
    }
    return {
      valid: true,
      config: { fastPeriod: c.fastPeriod, slowPeriod: c.slowPeriod },
    };
  }

  return { valid: false, error: `Unknown strategy: ${strategy}` };
}

export function getRequiredPeriod(config: StrategyConfig): number {
  if (isSingleSmaConfig(config)) return config.period;
  if (isSmaCrossoverConfig(config)) return config.slowPeriod;
  return 200;
}
