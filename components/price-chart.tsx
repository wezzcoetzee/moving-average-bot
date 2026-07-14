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

interface PriceChartProps {
  prices: number[];
  movingAverageData?: Record<string, number>;
  atrStopPrice?: number | null;
  atrStopTriggered?: boolean;
  days?: number;
}

export function PriceChart({
  prices,
  movingAverageData,
  atrStopPrice,
  atrStopTriggered,
  days = 30,
}: PriceChartProps) {
  const data = useMemo(() => {
    const now = new Date();
    return prices.map((price, index) => {
      const date = new Date(now);
      date.setDate(date.getDate() - (prices.length - 1 - index));
      return {
        date: format(date, "MMM d"),
        price,
        fullDate: date,
      };
    });
  }, [prices]);

  const allValues = atrStopPrice ? [...prices, atrStopPrice] : prices;
  const minPrice = Math.min(...allValues) * 0.995;
  const maxPrice = Math.max(...allValues) * 1.005;

  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor="#a3a3a3"
                stopOpacity={0.3}
              />
              <stop
                offset="100%"
                stopColor="#a3a3a3"
                stopOpacity={0}
              />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#71717a", fontSize: 12 }}
            dy={10}
            interval="preserveStartEnd"
          />
          <YAxis
            domain={[minPrice, maxPrice]}
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#71717a", fontSize: 12 }}
            tickFormatter={(value) => `$${value.toLocaleString()}`}
            width={80}
            orientation="right"
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#0a0a0a",
              border: "1px solid rgba(163,163,163,0.3)",
              borderRadius: "0",
              boxShadow: "0 4px 12px rgba(0,0,0,0.5)",
            }}
            labelStyle={{ color: "#e8e8e8", fontFamily: "var(--font-mono)", fontSize: 11 }}
            itemStyle={{ color: "#a3a3a3", fontFamily: "var(--font-mono)", fontWeight: 700 }}
            formatter={(value) => [
              `$${(value ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
              "Price",
            ]}
          />
          {movingAverageData && Object.entries(movingAverageData).map(([key, maValue]) => (
            <ReferenceLine
              key={key}
              y={maValue}
              stroke="#71717a"
              strokeDasharray="5 5"
              label={{
                value: `${key === "value" ? "MA" : key.toUpperCase()}: $${maValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
                fill: "#71717a",
                fontSize: 12,
                position: "left",
              }}
            />
          ))}
          {atrStopPrice && (() => {
            const stopColor = atrStopTriggered ? "#ef4444" : "#f97316";
            const stopLabel = atrStopTriggered ? "Stop (hit)" : "Stop";
            return (
              <ReferenceLine
                y={atrStopPrice}
                stroke={stopColor}
                strokeDasharray="3 3"
                label={{
                  value: `${stopLabel}: $${atrStopPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}`,
                  fill: stopColor,
                  fontSize: 12,
                  position: "left",
                }}
              />
            );
          })()}
          <Area
            type="monotone"
            dataKey="price"
            stroke="#a3a3a3"
            strokeWidth={2}
            fill="url(#priceGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

