import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { error as logError } from "@/lib/logger";

type SnapshotRow = {
  id: string;
  currency_id: string;
  cumulative_pnl_usd: number;
  cumulative_pnl_pct: number;
  unrealized_pnl_usd: number;
  unrealized_pnl_pct: number;
  position_type: string | null;
  current_price: number;
  entry_price: number | null;
  moving_average_data: unknown;
  wallet_balance: number;
  position_size: number;
  position_value: number;
  timestamp: Date;
};

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse> {
  try {
    const { botId } = await params;

    const ps = db.sql.public.position_snapshots;
    const ws = db.sql.public.wallet_snapshots;

    const snapshotRowSpec = {
      id: ps.columns.id,
      currency_id: ps.columns.currency_id,
      cumulative_pnl_usd: ps.columns.cumulative_pnl_usd,
      cumulative_pnl_pct: ps.columns.cumulative_pnl_pct,
      unrealized_pnl_usd: ps.columns.unrealized_pnl_usd,
      unrealized_pnl_pct: ps.columns.unrealized_pnl_pct,
      position_type: ps.columns.position_type,
      current_price: ps.columns.current_price,
      entry_price: ps.columns.entry_price,
      moving_average_data: ps.columns.moving_average_data,
      wallet_balance: ps.columns.wallet_balance,
      position_size: ps.columns.position_size,
      position_value: ps.columns.position_value,
      timestamp: ps.columns.timestamp,
    };

    const [currencies, latestSnapshots, firstSnapshots, closedTrades, walletSnapshots] =
      await Promise.all([
        db.orm.public.Currency.where({ botId, isActive: true }).all(),
        db.query(
          db.raw.sql`
            SELECT DISTINCT ON (ps.currency_id)
              ps.id, ps.currency_id, ps.cumulative_pnl_usd, ps.cumulative_pnl_pct,
              ps.unrealized_pnl_usd, ps.unrealized_pnl_pct, ps.position_type,
              ps.current_price, ps.entry_price, ps.moving_average_data,
              ps.wallet_balance, ps.position_size, ps.position_value, ps.timestamp
            FROM position_snapshots ps
            INNER JOIN currencies c ON c.id = ps.currency_id
            WHERE c.bot_id = ${botId}
            ORDER BY ps.currency_id, ps.timestamp DESC
          `
            .returnsRow(snapshotRowSpec)
            .build()
        ),
        db.query(
          db.raw.sql`
            SELECT DISTINCT ON (ps.currency_id)
              ps.id, ps.currency_id, ps.cumulative_pnl_usd, ps.cumulative_pnl_pct,
              ps.unrealized_pnl_usd, ps.unrealized_pnl_pct, ps.position_type,
              ps.current_price, ps.entry_price, ps.moving_average_data,
              ps.wallet_balance, ps.position_size, ps.position_value, ps.timestamp
            FROM position_snapshots ps
            INNER JOIN currencies c ON c.id = ps.currency_id
            WHERE c.bot_id = ${botId}
            ORDER BY ps.currency_id, ps.timestamp ASC
          `
            .returnsRow(snapshotRowSpec)
            .build()
        ),
        db.orm.public.Trade
          .where({ status: "CLOSED" })
          .where((t) => t.currency.some({ botId }))
          .select("currencyId", "profitUsd", "profitPercent")
          .all(),
        db.query(
          db.raw.sql`
            (SELECT id, balance, timestamp FROM wallet_snapshots WHERE bot_id = ${botId} ORDER BY timestamp ASC LIMIT 1)
            UNION ALL
            (SELECT id, balance, timestamp FROM wallet_snapshots WHERE bot_id = ${botId} ORDER BY timestamp DESC LIMIT 1)
          `
            .returnsRow({
              id: ws.columns.id,
              balance: ws.columns.balance,
              timestamp: ws.columns.timestamp,
            })
            .build()
        ),
      ]);

    const transformSnapshot = (s: SnapshotRow) => ({
      id: s.id,
      currencyId: s.currency_id,
      cumulativePnlUsd: s.cumulative_pnl_usd,
      cumulativePnlPct: s.cumulative_pnl_pct,
      unrealizedPnlUsd: s.unrealized_pnl_usd,
      unrealizedPnlPct: s.unrealized_pnl_pct,
      positionType: s.position_type,
      currentPrice: s.current_price,
      entryPrice: s.entry_price,
      movingAverageData: s.moving_average_data,
      walletBalance: s.wallet_balance,
      positionSize: s.position_size,
      positionValue: s.position_value,
      timestamp: s.timestamp,
    });

    const latestSnapshotMap = new Map(
      latestSnapshots.map((s) => [s.currency_id, transformSnapshot(s)])
    );
    const firstSnapshotMap = new Map(
      firstSnapshots.map((s) => [s.currency_id, transformSnapshot(s)])
    );

    type TradeStats = { totalPnlUsd: number; totalPnlPct: number; total: number; winning: number };
    const tradeStatsMap = new Map<string, TradeStats>();
    for (const trade of closedTrades) {
      const stats = tradeStatsMap.get(trade.currencyId) ?? {
        totalPnlUsd: 0,
        totalPnlPct: 0,
        total: 0,
        winning: 0,
      };
      stats.totalPnlUsd += trade.profitUsd ?? 0;
      stats.totalPnlPct += trade.profitPercent ?? 0;
      stats.total += 1;
      if ((trade.profitPercent ?? 0) > 0) stats.winning += 1;
      tradeStatsMap.set(trade.currencyId, stats);
    }

    const summaries = currencies.map((currency) => {
      const tradeStats = tradeStatsMap.get(currency.id) ?? {
        totalPnlUsd: 0,
        totalPnlPct: 0,
        total: 0,
        winning: 0,
      };
      return {
        currencyId: currency.id,
        symbol: currency.symbol,
        name: currency.name,
        latestSnapshot: latestSnapshotMap.get(currency.id) ?? null,
        firstSnapshot: firstSnapshotMap.get(currency.id) ?? null,
        totalRealizedPnlUsd: tradeStats.totalPnlUsd,
        totalRealizedPnlPct: tradeStats.totalPnlPct,
        totalTrades: tradeStats.total,
        winningTrades: tradeStats.winning,
      };
    });

    const firstWalletSnapshot = walletSnapshots[0] ?? null;
    const latestWalletSnapshot =
      walletSnapshots.length > 1 ? walletSnapshots[1] : walletSnapshots[0] ?? null;

    const startingBalance = firstWalletSnapshot?.balance ?? 0;
    const currentBalance = latestWalletSnapshot?.balance ?? 0;

    const overallCumulativePnlUsd = summaries.reduce(
      (sum, s) => sum + (s.latestSnapshot?.cumulativePnlUsd ?? s.totalRealizedPnlUsd),
      0
    );
    const overallCumulativePnlPct =
      startingBalance > 0 ? (overallCumulativePnlUsd / startingBalance) * 100 : 0;

    const totalReturnPct =
      startingBalance > 0
        ? ((currentBalance - startingBalance) / startingBalance) * 100
        : 0;

    return NextResponse.json({
      currencies: summaries,
      overall: {
        cumulativePnlUsd: overallCumulativePnlUsd,
        cumulativePnlPct: overallCumulativePnlPct,
        startingBalance,
        currentBalance,
        totalReturnPct,
      },
    });
  } catch (error) {
    logError("Error fetching position summary", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch position summary" }, { status: 500 });
  }
}
