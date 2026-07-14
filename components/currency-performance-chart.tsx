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

export function CurrencyPerformanceChart({ snapshots, mode }: ChartProps) {
  const data = useMemo(() => {
    return snapshots.map((snapshot) => ({
      date: format(new Date(snapshot.timestamp), "MMM d"),
      fullDate: snapshot.timestamp,
      cumulativePnlUsd: snapshot.cumulativePnlUsd,
      cumulativePnlPct: snapshot.cumulativePnlPct,
      unrealizedPnlUsd: snapshot.unrealizedPnlUsd,
      unrealizedPnlPct: snapshot.unrealizedPnlPct,
      positionType: snapshot.positionType,
      currentPrice: snapshot.currentPrice,
      movingAverageData: snapshot.movingAverageData,
    }));
  }, [snapshots]);

  if (data.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center text-muted-foreground">
        No performance data yet
      </div>
    );
  }

  const dataKey = mode === "usd" ? "cumulativePnlUsd" : "cumulativePnlPct";
  const values = data.map((d) => d[dataKey]);
  const [domainMin, domainMax] = calculateChartDomain(values);

  return (
    <div className="h-[200px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient
              id="currencyPerformanceGradient"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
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
            tick={{ fill: CHART_COLORS.tick, fontSize: 11 }}
            dy={10}
            interval="preserveStartEnd"
          />
          <YAxis
            domain={[domainMin, domainMax]}
            axisLine={false}
            tickLine={false}
            tick={{ fill: CHART_COLORS.tick, fontSize: 11 }}
            tickFormatter={(value) => formatAxisValue(value, mode)}
            width={60}
            orientation="right"
          />
          <Tooltip
            contentStyle={tooltipContentStyle}
            labelStyle={tooltipLabelStyle}
            itemStyle={{ fontFamily: "var(--font-mono)", fontWeight: 700 }}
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
            fill="url(#currencyPerformanceGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
