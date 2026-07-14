"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RefreshCw, ChevronDown, Settings, TrendingUp, TrendingDown } from "lucide-react";
import { PriceDigits } from "./price-digits";
import type { CardHeaderProps, PriceDisplayProps, ClosePercentage } from "./types";

function LiveIndicator({ isLive }: { isLive: boolean }) {
  return (
    <div className="flex items-center gap-1.5" role="status" aria-live="polite">
      <span className="relative flex h-2 w-2" aria-hidden="true">
        <span
          className={`absolute inline-flex h-full w-full rounded-full ${
            isLive ? "animate-ping bg-green opacity-75" : "bg-yellow opacity-50"
          }`}
        />
        <span
          className={`relative inline-flex h-2 w-2 rounded-full ${
            isLive ? "bg-green" : "bg-yellow"
          }`}
        />
      </span>
      <span className="text-xs text-muted-foreground">
        {isLive ? "LIVE" : "POLLING"}
      </span>
    </div>
  );
}

function ClosePositionDropdown({
  closing,
  onClose,
}: {
  closing: boolean;
  onClose: (percentage: ClosePercentage) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-6 px-2 text-xs"
          disabled={closing}
        >
          {closing ? (
            <RefreshCw className="h-3 w-3 animate-spin" />
          ) : (
            <>
              Close
              <ChevronDown className="ml-1 h-3 w-3" />
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem onClick={() => onClose(10)}>
          Close 10%
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onClose(25)}>
          Close 25%
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onClose(50)}>
          Close 50%
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => onClose(100)}
          className="text-destructive focus:text-destructive"
        >
          Close 100%
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function PriceDisplay({
  displayPrice,
  priceChange24h,
  priceFlash,
  prevPrice,
  loading,
}: PriceDisplayProps) {
  if (loading && !displayPrice) {
    return <div className="h-10 w-32 animate-pulse rounded bg-muted" />;
  }

  if (!displayPrice) {
    return <span className="text-muted-foreground">Unable to load</span>;
  }

  return (
    <>
      <span
        className={`text-3xl font-semibold tracking-tight tabular-nums transition-colors duration-300 ${
          priceFlash === "up"
            ? "text-green"
            : priceFlash === "down"
              ? "text-red"
              : ""
        }`}
      >
        <span className="inline-flex">
          <span>$</span>
          <PriceDigits price={displayPrice} prevPrice={prevPrice} flash={priceFlash} />
        </span>
      </span>
      {priceChange24h !== null && (
        <span
          className={`flex items-center text-sm font-medium ${
            priceChange24h >= 0 ? "text-green" : "text-red"
          }`}
        >
          {priceChange24h >= 0 ? (
            <TrendingUp className="mr-1 h-4 w-4" />
          ) : (
            <TrendingDown className="mr-1 h-4 w-4" />
          )}
          {priceChange24h >= 0 ? "+" : ""}
          {priceChange24h.toFixed(2)}%
        </span>
      )}
    </>
  );
}

export function CardHeader({
  currency,
  position,
  livePrice,
  priceData,
  closing,
  refreshing,
  onClosePosition,
  onRefresh,
  onSettingsOpen,
}: CardHeaderProps) {
  const isLong = position ? position.size > 0 : null;
  const positionType = isLong !== null ? (isLong ? "LONG" : "SHORT") : null;
  const hasData = livePrice !== undefined || priceData;

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium text-muted-foreground">
          {currency.symbol}
        </span>
        {positionType && (
          <Badge
            variant={isLong ? "default" : "destructive"}
            className={
              isLong
                ? "bg-green/20 text-green border-green/30 font-display text-xs"
                : "bg-red/20 text-red border-red/30 font-display text-xs"
            }
          >
            {positionType}
          </Badge>
        )}
        {positionType && (
          <ClosePositionDropdown closing={closing} onClose={onClosePosition} />
        )}
        {hasData && <LiveIndicator isLive={livePrice !== undefined} />}
        {!livePrice && !refreshing && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-muted-foreground hover:text-foreground"
            onClick={onRefresh}
            disabled={refreshing}
            aria-label="Refresh price"
          >
            <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
          </Button>
        )}
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 text-muted-foreground hover:text-foreground"
        onClick={onSettingsOpen}
        aria-label={`${currency.symbol} settings`}
      >
        <Settings className="h-4 w-4" />
      </Button>
    </div>
  );
}
