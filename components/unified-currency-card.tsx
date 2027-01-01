"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Card, CardContent, CardHeader as UICardHeader } from "@/components/ui/card";
import { LazyPriceChart as PriceChart } from "./charts/lazy-charts";
import { CurrencySettingsDialog } from "./currency-settings-dialog";
import { useVisibilityPolling } from "@/hooks/use-visibility-polling";
import type { Currency, WalletPosition } from "@/types";
import {
  CardHeader,
  PriceDisplay,
  PositionInfo,
  CardFooter,
  type PriceData,
  type ClosePercentage,
  type ClosePositionResult,
  type PriceFlash,
} from "./currency-card";

interface UnifiedCurrencyCardProps {
  currency: Currency;
  position?: WalletPosition;
  livePrice?: number;
  onToggleActive: (id: string, isActive: boolean) => void;
  onDelete: (id: string) => void;
  onEdit: (currency: Currency) => void;
  onClosePosition: (symbol: string, percentage?: ClosePercentage) => Promise<ClosePositionResult>;
}

export function UnifiedCurrencyCard({
  currency,
  position,
  livePrice,
  onToggleActive,
  onDelete,
  onEdit,
  onClosePosition,
}: UnifiedCurrencyCardProps) {
  const [priceData, setPriceData] = useState<PriceData | null>(null);
  const [prevPrice, setPrevPrice] = useState<number | null>(null);
  const [priceFlash, setPriceFlash] = useState<PriceFlash>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [closing, setClosing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const prevLivePriceRef = useRef<number | undefined>(undefined);
  const displayPrice = livePrice ?? priceData?.currentPrice;

  const priceChange24h = (() => {
    if (!displayPrice || !priceData?.historicalPrices?.length) return null;
    const prices = priceData.historicalPrices;
    const yesterdayClose = prices.length >= 2 ? prices[prices.length - 2] : prices[prices.length - 1];
    if (!yesterdayClose || yesterdayClose <= 0) return null;
    return ((displayPrice - yesterdayClose) / yesterdayClose) * 100;
  })();

  const loadPrice = async (): Promise<PriceData | null> => {
    const config = currency.strategyConfig as Record<string, number>;
    const strategyParam = currency.strategy ?? "SINGLE_SMA";
    const params = new URLSearchParams({ strategy: strategyParam });
    if (strategyParam === "SMA_CROSSOVER") {
      params.set("fastPeriod", String(config.fastPeriod));
      params.set("slowPeriod", String(config.slowPeriod));
    } else {
      params.set("ma", String(config.period));
    }
    const res = await fetch(`/api/price/${currency.symbol}?${params.toString()}`);
    return res.ok ? await res.json() : null;
  };

  const applyPrice = (data: PriceData | null) => {
    if (data) {
      if (!livePrice && priceData && data.currentPrice !== priceData.currentPrice) {
        setPrevPrice(priceData.currentPrice);
        if (data.currentPrice > priceData.currentPrice) {
          setPriceFlash("up");
        } else {
          setPriceFlash("down");
        }
        setTimeout(() => setPriceFlash(null), 1000);
      }

      setPriceData(data);
      setLastUpdated(new Date());
    }
    setLoading(false);
    setRefreshing(false);
  };

  const fetchPrice = () =>
    loadPrice()
      .catch(() => null)
      .then(applyPrice);

  useEffect(() => {
    if (livePrice !== undefined) {
      const prevLivePrice = prevLivePriceRef.current;

      if (prevLivePrice !== undefined && livePrice !== prevLivePrice) {
        setPrevPrice(prevLivePrice);
        if (livePrice > prevLivePrice) {
          setPriceFlash("up");
        } else {
          setPriceFlash("down");
        }
        setTimeout(() => setPriceFlash(null), 1000);
        setLastUpdated(new Date());
      }

      prevLivePriceRef.current = livePrice;
    }
  }, [livePrice]);

  const strategyKey = JSON.stringify(currency.strategyConfig);

  const pollPrice = useCallback(() => {
    fetchPrice();
  }, [currency.symbol, strategyKey]);

  useEffect(() => {
    fetchPrice();
  }, [currency.symbol, strategyKey]);

  useVisibilityPolling({
    onPoll: pollPrice,
    intervalMs: livePrice ? 300000 : 60000,
  });

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchPrice();
  };

  const handleClosePosition = async (percentage: ClosePercentage) => {
    setClosing(true);
    try {
      const result = await onClosePosition(currency.symbol, percentage);
      const { toast } = await import("sonner");
      if (result.success) {
        const message = result.forcedFullClose
          ? "Position fully closed (remaining would be below minimum)"
          : `Closed ${percentage}% of position`;
        toast.success(message);
      } else {
        toast.error(result.message || "Failed to close position");
      }
    } catch {
      const { toast } = await import("sonner");
      toast.error("Failed to close position");
    } finally {
      setClosing(false);
    }
  };

  return (
    <>
      <Card className="border-border bg-card/50 overflow-hidden">
        <UICardHeader className="pb-2">
          <CardHeader
            currency={currency}
            position={position}
            livePrice={livePrice}
            priceData={priceData}
            closing={closing}
            refreshing={refreshing}
            onClosePosition={handleClosePosition}
            onRefresh={handleManualRefresh}
            onSettingsOpen={() => setSettingsOpen(true)}
          />

          <div className="flex items-baseline gap-2">
            <PriceDisplay
              displayPrice={displayPrice}
              priceChange24h={priceChange24h}
              priceFlash={priceFlash}
              prevPrice={prevPrice}
              loading={loading}
            />
          </div>
        </UICardHeader>

        <CardContent className="pt-4">
          {position && <PositionInfo position={position} />}

          {priceData && priceData.historicalPrices.length > 0 ? (
            <PriceChart
              prices={
                displayPrice
                  ? [...priceData.historicalPrices.slice(0, -1), displayPrice]
                  : priceData.historicalPrices
              }
              movingAverageData={priceData.movingAverageData}
              atrStopPrice={currency.trades?.[0]?.atrStopPrice}
              atrStopTriggered={currency.trades?.[0]?.atrStopTriggered}
            />
          ) : loading ? (
            <div className="h-[300px] animate-pulse rounded bg-muted" />
          ) : (
            <div className="flex h-[300px] items-center justify-center text-muted-foreground">
              No price data available
            </div>
          )}

          {(displayPrice || priceData) && (
            <CardFooter
              currency={currency}
              priceData={priceData}
              lastUpdated={lastUpdated}
            />
          )}
        </CardContent>
      </Card>

      <CurrencySettingsDialog
        currency={currency}
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onToggleActive={onToggleActive}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </>
  );
}
