"use client";

import type { PositionInfoProps } from "./types";

export function PositionInfo({ position }: PositionInfoProps) {
  return (
    <div className="mb-4 grid grid-cols-2 md:grid-cols-4 gap-4 border border-border bg-background/50 p-4">
      <div>
        <span className="text-xs text-muted-foreground">Entry</span>
        <p className="font-mono text-sm">${position.entryPrice.toLocaleString()}</p>
      </div>
      <div>
        <span className="text-xs text-muted-foreground">Size</span>
        <p className="font-mono text-sm">{Math.abs(position.size).toFixed(4)}</p>
      </div>
      <div>
        <span className="text-xs text-muted-foreground">Value</span>
        <p className="font-mono text-sm">${position.positionValue.toLocaleString()}</p>
      </div>
      <div>
        <span className="text-xs text-muted-foreground">uPnL</span>
        <p
          className={`font-mono text-sm metric-value ${
            position.unrealizedPnl >= 0 ? "text-green" : "text-red"
          }`}
        >
          {position.unrealizedPnl >= 0 ? "+" : ""}${position.unrealizedPnl.toFixed(2)}
        </p>
      </div>
    </div>
  );
}
