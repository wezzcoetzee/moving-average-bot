import type { Currency, WalletPosition } from "@/types";

export type ClosePercentage = 10 | 25 | 50 | 100;

export interface ClosePositionResult {
  success: boolean;
  message: string;
  forcedFullClose?: boolean;
}

export interface PriceData {
  currentPrice: number;
  movingAverageData: Record<string, number>;
  strategy: string;
  priceChange24h: number;
  isAboveMA: boolean;
  historicalPrices: number[];
}

export type PriceFlash = "up" | "down" | null;

export interface CardHeaderProps {
  currency: Currency;
  position?: WalletPosition;
  livePrice?: number;
  priceData: PriceData | null;
  closing: boolean;
  refreshing: boolean;
  onClosePosition: (percentage: ClosePercentage) => void;
  onRefresh: () => void;
  onSettingsOpen: () => void;
}

export interface PriceDisplayProps {
  displayPrice: number | undefined;
  priceChange24h: number | null;
  priceFlash: PriceFlash;
  prevPrice: number | null;
  loading: boolean;
}

export interface PositionInfoProps {
  position: WalletPosition;
}

export interface CardFooterProps {
  currency: Currency;
  priceData: PriceData | null;
  lastUpdated: Date | null;
}

export interface PriceDigitsProps {
  price: number;
  prevPrice: number | null;
  flash: PriceFlash;
}
