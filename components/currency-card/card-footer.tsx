"use client";

import type { CardFooterProps } from "./types";

function formatMargin(value: number): string {
  if (value >= 1000) {
    return `$${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
  }
  return `$${value}`;
}

export function CardFooter({ currency, priceData, lastUpdated }: CardFooterProps) {
  return (
    <div className="mt-4 flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
      <div className="flex items-center gap-4">
        {lastUpdated && (
          <span>Updated {lastUpdated.toLocaleTimeString()}</span>
        )}
        {priceData && (
          <span>
            {currency.strategy === "SMA_CROSSOVER"
              ? `${currency.strategyConfig.fastPeriod}/${currency.strategyConfig.slowPeriod} SMA: $${(priceData.movingAverageData.fast ?? 0).toLocaleString(undefined, { maximumFractionDigits: 0 })} / $${(priceData.movingAverageData.slow ?? 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
              : `${currency.strategyConfig.period} SMA: $${(priceData.movingAverageData.value ?? 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
          </span>
        )}
        {currency.trades?.[0]?.atrStopPrice != null && (
          <span className={currency.trades[0].atrStopTriggered ? "text-red" : "text-yellow"}>
            Stop: ${currency.trades[0].atrStopPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </span>
        )}
      </div>
      <div className="flex items-center gap-4">
        <span>
          {currency.longLeverage}x/{currency.shortLeverage}x
        </span>
        <span>{formatMargin(currency.marginAllocation)}</span>
        <span>Hyperliquid</span>
      </div>
    </div>
  );
}
