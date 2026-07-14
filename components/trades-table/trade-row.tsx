"use client";

import { useState } from "react";
import { TableCell, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import type { Trade } from "./types";
import { formatPrice, formatPnl } from "./format-utils";

interface TradeRowProps {
  trade: Trade;
}

export function TradeRow({ trade }: TradeRowProps) {
  const [expanded, setExpanded] = useState(false);
  const hasPartialCloses = trade.partialCloses && trade.partialCloses.length > 0;
  const showExpandButton = hasPartialCloses;

  const realizedPnlUsd = trade.partialCloses?.reduce(
    (sum, pc) => sum + (pc.profitUsd ?? 0),
    0
  ) ?? 0;

  const remainingQty = trade.remainingQuantity ?? trade.quantity;
  const originalQty = trade.quantity;

  return (
    <>
      <TableRow className="border-border">
        <TableCell className="font-medium">
          <div className="flex items-center gap-2">
            {showExpandButton && (
              <Button
                variant="ghost"
                size="icon"
                className="h-5 w-5 p-0"
                onClick={() => setExpanded(!expanded)}
                aria-label={expanded ? "Collapse partial closes" : "Expand partial closes"}
              >
                {expanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </Button>
            )}
            {trade.currency.symbol}
          </div>
        </TableCell>
        <TableCell>
          <Badge
            variant={trade.type === "LONG" ? "default" : "destructive"}
            className={`${
              trade.type === "LONG"
                ? "bg-green/20 text-green"
                : "bg-red/20 text-red"
            }`}
          >
            {trade.type}
          </Badge>
        </TableCell>
        <TableCell>
          <Badge
            variant="outline"
            className={`${
              trade.status === "OPEN"
                ? "border-blue/50 text-blue"
                : trade.status === "CLOSED"
                  ? "border-muted-foreground text-muted-foreground"
                  : "border-yellow/50 text-yellow"
            }`}
          >
            {trade.status}
          </Badge>
        </TableCell>
        <TableCell className="text-right font-mono">
          {formatPrice(trade.entryPrice)}
        </TableCell>
        <TableCell className="text-right font-mono">
          {trade.exitPrice ? formatPrice(trade.exitPrice) : "-"}
        </TableCell>
        <TableCell className="text-right font-mono">
          {trade.leverage}x
        </TableCell>
        <TableCell className="text-right">
          {hasPartialCloses && trade.status === "OPEN" ? (
            <div className="flex flex-col text-right font-mono">
              <span className={realizedPnlUsd >= 0 ? "text-green" : "text-red"}>
                {formatPnl(realizedPnlUsd, "$")} realized
              </span>
              <span className="text-xs text-muted-foreground">
                {remainingQty.toFixed(6)} remaining
              </span>
            </div>
          ) : (
            <span
              className={`font-mono ${
                trade.profitPercent !== null
                  ? trade.profitPercent >= 0
                    ? "text-green"
                    : "text-red"
                  : ""
              }`}
            >
              {trade.profitPercent !== null
                ? `${formatPnl(trade.profitPercent)}%`
                : "-"}
            </span>
          )}
        </TableCell>
        <TableCell
          className={`text-right font-mono ${
            trade.profitUsd !== null
              ? trade.profitUsd >= 0
                ? "text-green"
                : "text-red"
              : ""
          }`}
        >
          {trade.profitUsd !== null ? formatPnl(trade.profitUsd, "$") : "-"}
        </TableCell>
        <TableCell className="text-muted-foreground">
          {format(new Date(trade.openedAt), "MMM d, HH:mm")}
        </TableCell>
      </TableRow>
      {expanded && hasPartialCloses && (
        <>
          {trade.partialCloses!.map((pc, index) => {
            const closedQty = pc.quantity;
            const pctOfOriginal = ((closedQty / originalQty) * 100).toFixed(0);

            return (
              <TableRow
                key={pc.id}
                className="border-border bg-muted/30"
              >
                <TableCell className="pl-12 text-muted-foreground">
                  <span className="flex items-center gap-2">
                    <span className="text-xs">└</span>
                    Close #{index + 1} ({pctOfOriginal}%)
                  </span>
                </TableCell>
                <TableCell colSpan={2} />
                <TableCell className="text-right font-mono text-muted-foreground">
                  {closedQty.toFixed(6)}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {formatPrice(pc.exitPrice)}
                </TableCell>
                <TableCell />
                <TableCell
                  className={`text-right font-mono ${
                    pc.profitPercent !== null
                      ? pc.profitPercent >= 0
                        ? "text-green"
                        : "text-red"
                      : ""
                  }`}
                >
                  {pc.profitPercent !== null
                    ? `${formatPnl(pc.profitPercent)}%`
                    : "-"}
                </TableCell>
                <TableCell
                  className={`text-right font-mono ${
                    pc.profitUsd !== null
                      ? pc.profitUsd >= 0
                        ? "text-green"
                        : "text-red"
                      : ""
                  }`}
                >
                  {pc.profitUsd !== null ? formatPnl(pc.profitUsd, "$") : "-"}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {format(new Date(pc.closedAt), "MMM d, HH:mm")}
                </TableCell>
              </TableRow>
            );
          })}
        </>
      )}
    </>
  );
}
