export interface PartialClose {
  id: string;
  quantity: number;
  exitPrice: number;
  profitPercent: number | null;
  profitUsd: number | null;
  closedAt: string;
}

export interface Trade {
  id: string;
  type: "LONG" | "SHORT";
  status: "OPEN" | "CLOSED" | "CANCELLED";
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
  currency: {
    symbol: string;
    name: string;
  };
  partialCloses?: PartialClose[];
}
