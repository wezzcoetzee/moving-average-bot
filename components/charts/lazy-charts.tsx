"use client";

import dynamic from "next/dynamic";

function ChartSkeleton({ height = 300 }: { height?: number }) {
  return (
    <div
      className="animate-pulse bg-muted"
      style={{ height: `${height}px` }}
    />
  );
}

export const LazyPerformanceChart = dynamic(
  () =>
    import("@/components/performance-chart").then((mod) => ({
      default: mod.PerformanceChart,
    })),
  { loading: () => <ChartSkeleton height={300} />, ssr: false }
);

export const LazyBalanceChart = dynamic(
  () =>
    import("@/components/balance-chart").then((mod) => ({
      default: mod.BalanceChart,
    })),
  { loading: () => <ChartSkeleton height={200} />, ssr: false }
);

export const LazyPriceChart = dynamic(
  () =>
    import("@/components/price-chart").then((mod) => ({
      default: mod.PriceChart,
    })),
  { loading: () => <ChartSkeleton height={300} />, ssr: false }
);
