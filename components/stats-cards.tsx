"use client";

import { Card, CardContent } from "@/components/ui/card";
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Percent,
  DollarSign,
  BarChart3,
} from "lucide-react";

interface Stats {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  totalProfitPercent: number;
  totalProfitUsd: number;
  averageProfitPercent: number;
}

interface StatsCardsProps {
  stats: Stats;
  walletBalance: number;
}

export function StatsCards({ stats, walletBalance }: StatsCardsProps) {
  const statItems = [
    {
      label: "Wallet Balance",
      value: `$${walletBalance.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
      icon: DollarSign,
      color: "text-chrome",
    },
    {
      label: "Total Trades",
      value: stats.totalTrades.toString(),
      icon: Activity,
      color: "text-chrome",
    },
    {
      label: "Win Rate",
      value: `${stats.winRate.toFixed(1)}%`,
      icon: BarChart3,
      color: stats.winRate >= 50 ? "text-green" : "text-red",
    },
    {
      label: "Total P/L",
      value: `${stats.totalProfitUsd >= 0 ? "+" : ""}$${Math.abs(stats.totalProfitUsd).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
      icon: stats.totalProfitUsd >= 0 ? TrendingUp : TrendingDown,
      color: stats.totalProfitUsd >= 0 ? "text-green" : "text-red",
    },
    {
      label: "Avg P/L per Trade",
      value: `${stats.averageProfitPercent >= 0 ? "+" : ""}${stats.averageProfitPercent.toFixed(2)}%`,
      icon: Percent,
      color:
        stats.averageProfitPercent >= 0 ? "text-green" : "text-red",
    },
    {
      label: "W/L",
      value: `${stats.winningTrades}/${stats.losingTrades}`,
      icon: Activity,
      color: "text-muted-foreground",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
      {statItems.map((item) => (
        <Card key={item.label} className="border-border bg-card/50">
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <item.icon className={`h-4 w-4 ${item.color}`} />
              <span className="text-xs text-muted-foreground">
                {item.label}
              </span>
            </div>
            <div className={`mt-2 text-xl font-bold metric-value ${item.color}`}>
              {item.value}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

