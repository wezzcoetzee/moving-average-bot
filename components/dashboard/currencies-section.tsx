"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Bot, ChevronDown, RefreshCw, XCircle } from "lucide-react";
import { UnifiedCurrencyCard } from "@/components/unified-currency-card";
import { AddCurrencyDialog } from "@/components/add-currency-dialog";
import type { Currency, CurrencyFormData, WalletPosition } from "@/types";
import type { HyperliquidPrices } from "@/hooks";

type ClosePercentage = 10 | 25 | 50 | 100;

interface CurrenciesSectionProps {
  currencies: Currency[];
  positions?: WalletPosition[];
  livePrices?: HyperliquidPrices;
  onAdd: (currency: CurrencyFormData) => Promise<void>;
  onToggleActive: (id: string, isActive: boolean) => Promise<void>;
  onDelete: (id: string) => void;
  onEdit: (currency: Currency) => void;
  onClosePosition: (symbol: string, percentage?: ClosePercentage) => Promise<{ success: boolean; message: string; forcedFullClose?: boolean }>;
  onCloseAll?: () => void;
  closingAll?: boolean;
}

export function CurrenciesSection({
  currencies,
  positions,
  livePrices,
  onAdd,
  onToggleActive,
  onDelete,
  onEdit,
  onClosePosition,
  onCloseAll,
  closingAll,
}: CurrenciesSectionProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  const getPosition = (symbol: string): WalletPosition | undefined =>
    positions?.find((p) => p.coin === symbol);

  const hasOpenPositions = positions && positions.length > 0;

  return (
    <div className="mt-8">
      <div className="mb-6 flex items-center justify-between pb-3 border-b border-chrome/20">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-2 hover:text-foreground/80 transition-colors"
        >
          <ChevronDown
            className={`h-5 w-5 transition-transform duration-200 ${
              isExpanded ? "" : "-rotate-90"
            }`}
          />
          <h2 className="text-2xl font-display tracking-wider">Tracked Currencies</h2>
        </button>
        <div className="flex items-center gap-3">
          {hasOpenPositions && onCloseAll && (
            <Button
              variant="outline"
              size="sm"
              onClick={onCloseAll}
              disabled={closingAll}
              className="gap-2 border-destructive/50 text-destructive hover:bg-destructive hover:text-destructive-foreground"
            >
              {closingAll ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <XCircle className="h-4 w-4" />
              )}
              {closingAll ? "Closing..." : "Close All"}
            </Button>
          )}
          <AddCurrencyDialog onAdd={onAdd} />
        </div>
      </div>

      {isExpanded && (
        currencies.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="grid gap-6">
            {currencies.map((currency) => (
              <UnifiedCurrencyCard
                key={currency.id}
                currency={currency}
                position={getPosition(currency.symbol)}
                livePrice={livePrices?.[currency.symbol]}
                onToggleActive={onToggleActive}
                onDelete={onDelete}
                onEdit={onEdit}
                onClosePosition={onClosePosition}
              />
            ))}
          </div>
        )
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <Card className="border-border bg-card/50">
      <CardContent className="flex flex-col items-center justify-center py-12">
        <Bot className="mb-4 h-12 w-12 text-muted-foreground" />
        <p className="text-lg font-medium">No currencies tracked</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Add a currency to start trading with the moving average strategy
        </p>
      </CardContent>
    </Card>
  );
}
