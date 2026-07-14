"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity } from "lucide-react";
import { LazyBalanceChart as BalanceChart } from "@/components/charts/lazy-charts";
import type { WalletSnapshot } from "@/types";

interface BalanceHistoryCardProps {
  snapshots: WalletSnapshot[];
}

export function BalanceHistoryCard({ snapshots }: BalanceHistoryCardProps) {
  if (snapshots.length === 0) return null;

  return (
    <Card className="mt-6 border-border bg-card/50">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base font-display">
          <Activity className="h-4 w-4 text-chrome" />
          Balance History
        </CardTitle>
      </CardHeader>
      <CardContent>
        <BalanceChart snapshots={snapshots} />
      </CardContent>
    </Card>
  );
}
