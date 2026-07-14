import type { CSSProperties } from "react";

export interface PositionSnapshot {
  id: string;
  currencyId: string;
  positionType: "LONG" | "SHORT" | null;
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

export interface ChartProps {
  snapshots: PositionSnapshot[];
  mode: "usd" | "percent";
}

export const CHART_COLORS = {
  stroke: "#a3a3a3",
  tick: "#71717a",
  gradientStart: "#a3a3a3",
} as const;

export const tooltipContentStyle: CSSProperties = {
  backgroundColor: "#0a0a0a",
  border: "1px solid rgba(163,163,163,0.3)",
  borderRadius: "0",
  boxShadow: "0 4px 12px rgba(0,0,0,0.5)",
};

export const tooltipLabelStyle: CSSProperties = {
  color: "#e8e8e8",
  fontFamily: "var(--font-mono)",
  fontSize: 11,
};

export function formatPnlValue(value: number, mode: "usd" | "percent"): string {
  const sign = value >= 0 ? "+" : "";
  if (mode === "usd") {
    return `${sign}$${value.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `${sign}${value.toFixed(2)}%`;
}

export function formatAxisValue(value: number, mode: "usd" | "percent"): string {
  if (mode === "usd") {
    return `$${value.toLocaleString()}`;
  }
  return `${value.toFixed(1)}%`;
}

export function calculateChartDomain(values: number[]): [number, number] {
  const minValue = Math.min(...values, 0);
  const maxValue = Math.max(...values, 0);
  const padding = Math.abs(maxValue - minValue) * 0.1 || 10;
  return [minValue - padding, maxValue + padding];
}
