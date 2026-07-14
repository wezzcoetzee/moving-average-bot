"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { format } from "date-fns";
import {
  type ChartProps,
  CHART_COLORS,
  tooltipContentStyle,
  tooltipLabelStyle,
  formatPnlValue,
  formatAxisValue,
  calculateChartDomain,
} from "./chart-config";

export { CurrencyPerformanceChart } from "./currency-performance-chart";
export type { ChartProps as PerformanceChartProps, PositionSnapshot } from "./chart-config";

export function PerformanceChart({ snapshots, mode }: ChartProps) {
  const data = useMemo(() => {
    const grouped = snapshots.reduce(
      (acc, snapshot) => {
        const dateKey = format(new Date(snapshot.timestamp), "yyyy-MM-dd");

        if (!acc[dateKey]) {
          acc[dateKey] = {
            date: format(new Date(snapshot.timestamp), "MMM d"),
            fullDate: snapshot.timestamp,
            cumulativePnlUsd: 0,
            unrealizedPnlUsd: 0,
            walletBalance: snapshot.walletBalance,
          };
        }

        acc[dateKey].cumulativePnlUsd += snapshot.cumulativePnlUsd;
        acc[dateKey].unrealizedPnlUsd += snapshot.unrealizedPnlUsd;

        return acc;
      },
      {} as Record<
        string,
        {
          date: string;
          fullDate: string;
          cumulativePnlUsd: number;
          unrealizedPnlUsd: number;
          walletBalance: number;
        }
      >
    );

    const startingBalance =
      snapshots.length > 0
        ? snapshots.reduce((earliest, s) =>
            new Date(s.timestamp) < new Date(earliest.timestamp) ? s : earliest
          ).walletBalance
        : 0;

    return Object.values(grouped)
      .sort(
        (a, b) =>
          new Date(a.fullDate).getTime() - new Date(b.fullDate).getTime()
      )
      .map((d) => ({
        ...d,
        cumulativePnlPct:
          startingBalance > 0
            ? (d.cumulativePnlUsd / startingBalance) * 100
            : 0,
        unrealizedPnlPct:
          startingBalance > 0
            ? (d.unrealizedPnlUsd / startingBalance) * 100
            : 0,
      }));
  }, [snapshots]);

  if (data.length === 0) {
    return (
      <div className="flex h-[300px] items-center justify-center text-muted-foreground">
        No performance data yet. The bot will record snapshots at each run.
      </div>
    );
  }

  const dataKey = mode === "usd" ? "cumulativePnlUsd" : "cumulativePnlPct";
  const values = data.map((d) => d[dataKey]);
  const [domainMin, domainMax] = calculateChartDomain(values);

  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="performanceGradient" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={CHART_COLORS.gradientStart}
                stopOpacity={0.3}
              />
              <stop
                offset="100%"
                stopColor={CHART_COLORS.gradientStart}
                stopOpacity={0}
              />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            tick={{ fill: CHART_COLORS.tick, fontSize: 12 }}
            dy={10}
            interval="preserveStartEnd"
          />
          <YAxis
            domain={[domainMin, domainMax]}
            axisLine={false}
            tickLine={false}
            tick={{ fill: CHART_COLORS.tick, fontSize: 12 }}
            tickFormatter={(value) => formatAxisValue(value, mode)}
            width={80}
            orientation="right"
          />
          <Tooltip
            contentStyle={tooltipContentStyle}
            labelStyle={tooltipLabelStyle}
            itemStyle={{
              color: CHART_COLORS.stroke,
              fontFamily: "var(--font-mono)",
              fontWeight: 700,
            }}
            formatter={(value) => [
              formatPnlValue(Number(value ?? 0), mode),
              "Cumulative P/L",
            ]}
          />
          <ReferenceLine
            y={0}
            stroke={CHART_COLORS.tick}
            strokeDasharray="5 5"
            strokeOpacity={0.5}
          />
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={CHART_COLORS.stroke}
            strokeWidth={2}
            fill="url(#performanceGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
