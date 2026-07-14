import type { ATRTriggeredInfo } from "./atr-trailing-stop";
import type { StrategyConfig, StrategySignal } from "./strategies";

export type PositionType = "LONG" | "SHORT";

export interface CurrencyPriceData {
  currentPrice: number;
  previousDayClose: number;
  historicalPrices: number[];
}

export type PriceDataMap = Map<string, CurrencyPriceData>;

export type SignalCacheEntry =
  | { ok: true; config: StrategyConfig; signal: StrategySignal }
  | { ok: false; error: string };

export type SignalCacheMap = Map<string, SignalCacheEntry>;

export interface TradeResult {
  success: boolean;
  message: string;
  trade?: {
    id: string;
    symbol: string;
    type: PositionType;
    entryPrice: number;
    leverage: number;
  };
  error?: string;
}

export interface BotRunResult {
  success: boolean;
  results: TradeResult[];
  timestamp: Date;
  walletBalance?: number;
  botName?: string;
  atrTriggeredStops?: ATRTriggeredInfo[];
  errors?: Array<{ message: string; error?: string }>;
}
