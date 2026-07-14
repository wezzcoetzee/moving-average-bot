"use client";

import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Trade } from "./trades-table/types";
import { TradeRow } from "./trades-table/trade-row";

interface TradesTableProps {
  trades: Trade[];
}

export function TradesTable({ trades }: TradesTableProps) {
  if (trades.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-muted-foreground">
        No trades yet
      </div>
    );
  }

  return (
    <div className="overflow-auto">
      <Table>
        <TableHeader>
          <TableRow className="border-border hover:bg-transparent">
            <TableHead className="text-muted-foreground">Symbol</TableHead>
            <TableHead className="text-muted-foreground">Type</TableHead>
            <TableHead className="text-muted-foreground">Status</TableHead>
            <TableHead className="text-right text-muted-foreground">
              Entry
            </TableHead>
            <TableHead className="text-right text-muted-foreground">
              Exit
            </TableHead>
            <TableHead className="text-right text-muted-foreground">
              Leverage
            </TableHead>
            <TableHead className="text-right text-muted-foreground">
              P/L %
            </TableHead>
            <TableHead className="text-right text-muted-foreground">
              P/L $
            </TableHead>
            <TableHead className="text-muted-foreground">Date</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {trades.map((trade) => (
            <TradeRow key={trade.id} trade={trade} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
