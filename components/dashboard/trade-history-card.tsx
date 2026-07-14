"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Activity, ChevronDown, ChevronUp } from "lucide-react";
import { TradesTable } from "@/components/trades-table";
import type { Trade } from "@/types";

interface TradeHistoryCardProps {
  trades: Trade[];
  initialLimit?: number;
}

export function TradeHistoryCard({ trades, initialLimit = 5 }: TradeHistoryCardProps) {
  const [showAll, setShowAll] = useState(false);
  const displayedTrades = showAll ? trades : trades.slice(0, initialLimit);

  return (
    <Card className="mt-8 border-border bg-card/50">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base font-display">
          <Activity className="h-4 w-4 text-chrome" />
          Trade History
        </CardTitle>
        {trades.length > initialLimit && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowAll(!showAll)}
            className="gap-1 text-muted-foreground"
          >
            {showAll ? (
              <>
                Show Less <ChevronUp className="h-4 w-4" />
              </>
            ) : (
              <>
                Show All <ChevronDown className="h-4 w-4" />
              </>
            )}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <TradesTable trades={displayedTrades} />
      </CardContent>
    </Card>
  );
}
