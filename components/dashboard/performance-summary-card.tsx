"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TrendingUp, DollarSign, Percent } from "lucide-react";
import { LazyPerformanceChart as PerformanceChart } from "@/components/charts/lazy-charts";
import type { PositionSummary, PositionSnapshot, PerformanceMode } from "@/types";

interface PerformanceSummaryCardProps {
  summary: PositionSummary;
  positionHistory: PositionSnapshot[];
}

export function PerformanceSummaryCard({
  summary,
  positionHistory,
}: PerformanceSummaryCardProps) {
  const [mode, setMode] = useState<PerformanceMode>("usd");

  return (
    <Card className="mt-6 border-border bg-card/50">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base font-display">
            <TrendingUp className="h-4 w-4 text-chrome" />
            Trading Performance
          </CardTitle>
          <ModeToggle mode={mode} onChange={setMode} />
        </div>
      </CardHeader>
      <CardContent>
        <SummaryStats overall={summary.overall} />
        <PerformanceChart snapshots={positionHistory} mode={mode} />
      </CardContent>
    </Card>
  );
}

function ModeToggle({
  mode,
  onChange,
}: {
  mode: PerformanceMode;
  onChange: (mode: PerformanceMode) => void;
}) {
  return (
    <div className="flex items-center gap-1 border border-border p-1">
      <Button
        variant={mode === "usd" ? "secondary" : "ghost"}
        size="sm"
        className="h-7 gap-1 px-2"
        onClick={() => onChange("usd")}
      >
        <DollarSign className="h-3 w-3" />
        USD
      </Button>
      <Button
        variant={mode === "percent" ? "secondary" : "ghost"}
        size="sm"
        className="h-7 gap-1 px-2"
        onClick={() => onChange("percent")}
      >
        <Percent className="h-3 w-3" />
        %
      </Button>
    </div>
  );
}

function SummaryStats({ overall }: { overall: PositionSummary["overall"] }) {
  return (
    <div className="mb-6 grid gap-4 md:grid-cols-4">
      <StatCard
        label="Cumulative P/L"
        value={overall.cumulativePnlUsd}
        format="currency"
        showSign
      />
      <StatCard
        label="Cumulative %"
        value={overall.cumulativePnlPct}
        format="percent"
        showSign
      />
      <StatCard
        label="Starting Balance"
        value={overall.startingBalance}
        format="currency"
      />
      <StatCard
        label="Total Return"
        value={overall.totalReturnPct}
        format="percent"
        showSign
      />
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: number;
  format: "currency" | "percent";
  showSign?: boolean;
}

function StatCard({ label, value, format, showSign }: StatCardProps) {
  const isPositive = value >= 0;
  const colorClass = showSign ? (isPositive ? "text-green" : "text-red") : "";

  const formatValue = () => {
    if (format === "currency") {
      const prefix = showSign && isPositive ? "+" : "";
      return `${prefix}$${Math.abs(value).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    }
    const prefix = showSign && isPositive ? "+" : "";
    return `${prefix}${value.toFixed(2)}%`;
  };

  return (
    <div className="border border-border bg-background/50 p-4">
      <div className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">
        {label}
      </div>
      <div className={`mt-1 text-3xl font-bold metric-value ${colorClass}`}>
        {formatValue()}
      </div>
    </div>
  );
}
