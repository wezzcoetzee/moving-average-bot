"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { format } from "date-fns";

interface WalletSnapshot {
  id: string;
  balance: number;
  timestamp: string;
}

interface BalanceChartProps {
  snapshots: WalletSnapshot[];
}

export function BalanceChart({ snapshots }: BalanceChartProps) {
  const data = useMemo(() => {
    return snapshots.map((snapshot) => ({
      date: format(new Date(snapshot.timestamp), "MMM d"),
      balance: snapshot.balance,
      fullDate: snapshot.timestamp,
    }));
  }, [snapshots]);

  if (data.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center text-muted-foreground">
        No balance history yet
      </div>
    );
  }

  const balances = snapshots.map((s) => s.balance);
  const minBalance = Math.min(...balances) * 0.95;
  const maxBalance = Math.max(...balances) * 1.05;

  return (
    <div className="h-[200px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="balanceGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a3a3a3" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#a3a3a3" stopOpacity={0} />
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
            domain={[minBalance, maxBalance]}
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
              "Balance",
            ]}
          />
          <Area
            type="monotone"
            dataKey="balance"
            stroke="#a3a3a3"
            strokeWidth={2}
            fill="url(#balanceGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

