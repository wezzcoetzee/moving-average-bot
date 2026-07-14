// Shared types for the MA Trading Bot application

// Currency types
export interface Currency {
  id: string;
  symbol: string;
  name: string;
  strategy: string;
  strategyConfig: Record<string, number>;
  longLeverage: number;
  shortLeverage: number;
  marginAllocation: number;
  isActive: boolean;
  atrTrailingEnabled: boolean;
  atrPeriod: number | null;
  atrMultiplier: number | null;
  atrClosePercent: number | null;
  trades?: { id: string; type: string; status: string; atrStopPrice: number | null; atrStopTriggered: boolean }[];
}

export interface CurrencyFormData {
  symbol: string;
  name: string;
  strategy: string;
  strategyConfig: Record<string, number>;
  longLeverage: number;
  shortLeverage: number;
  marginAllocation: number;
  atrTrailingEnabled: boolean;
  atrPeriod: number | null;
  atrMultiplier: number | null;
  atrClosePercent: number | null;
}

export interface CurrencyEditData {
  name: string;
  strategy: string;
  strategyConfig: Record<string, number>;
  longLeverage: number;
  shortLeverage: number;
  marginAllocation: number;
  atrTrailingEnabled?: boolean;
  atrPeriod?: number | null;
  atrMultiplier?: number | null;
  atrClosePercent?: number | null;
}

// Trade types
export type TradeType = "LONG" | "SHORT";
export type TradeStatus = "OPEN" | "CLOSED" | "CANCELLED";

export interface PartialClose {
  id: string;
  quantity: number;
  exitPrice: number;
  profitUsd: number | null;
  profitPercent: number | null;
  closedAt: string;
  isAtrStop: boolean;
}

export interface Trade {
  id: string;
  type: TradeType;
  status: TradeStatus;
  entryPrice: number;
  exitPrice: number | null;
  movingAverageData: Record<string, number>;
  leverage: number;
  profitPercent: number | null;
  profitUsd: number | null;
  walletBalance: number;
  closingBalance: number | null;
  quantity: number;
  remainingQuantity: number | null;
  openedAt: string;
  closedAt: string | null;
  extremePrice: number | null;
  atrStopPrice: number | null;
  atrStopOrderId: string | null;
  currency: {
    symbol: string;
    name: string;
  };
  partialCloses?: PartialClose[];
}

export interface TradeStats {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  totalProfitPercent: number;
  totalProfitUsd: number;
  averageProfitPercent: number;
}

// Wallet types
export interface WalletPosition {
  coin: string;
  size: number;
  entryPrice: number;
  positionValue: number;
  unrealizedPnl: number;
}

export interface WalletInfo {
  configured: boolean;
  balance: number;
  positions: WalletPosition[];
  walletAddress?: string;
}

export interface WalletSnapshot {
  id: string;
  balance: number;
  timestamp: string;
}

// Position types
export interface PositionSnapshot {
  id: string;
  currencyId: string;
  positionType: TradeType | null;
  currentPrice: number;
  entryPrice: number | null;
  movingAverageData: Record<string, number>;
  unrealizedPnlUsd: number;
  unrealizedPnlPct: number;
  cumulativePnlUsd: number;
  cumulativePnlPct: number;
  walletBalance: number;
  positionSize: number;
  positionValue: number;
  timestamp: string;
  currency: {
    symbol: string;
    name: string;
  };
}

export interface CurrencyPerformance {
  currencyId: string;
  symbol: string;
  name: string;
  latestSnapshot: PositionSnapshot | null;
  totalRealizedPnlUsd: number;
  totalRealizedPnlPct: number;
  totalTrades: number;
  winningTrades: number;
}

export interface OverallPerformance {
  cumulativePnlUsd: number;
  cumulativePnlPct: number;
  startingBalance: number;
  currentBalance: number;
  totalReturnPct: number;
}

export interface PositionSummary {
  currencies: CurrencyPerformance[];
  overall: OverallPerformance;
}

// Bot types
export interface Bot {
  id: string;
  name: string;
  walletAddress: string;
  isEnabled: boolean;
  maxLeverage: number;
  discordWebhookUrl: string | null;
  discordNotifyOnRun: boolean;
  lastRunAt: string | null;
  createdAt: string;
}

export interface GlobalSettings {
  id: string;
}

// Display mode types
export type PerformanceMode = "usd" | "percent";
