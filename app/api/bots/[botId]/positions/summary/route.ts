import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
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
  moving_average_data: Record<string, number>;
  wallet_balance: number;
  position_size: number;
  position_value: number;
  timestamp: Date;
};

type WalletRow = {
  id: string;
  balance: number;
  timestamp: Date;
};

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse> {
  try {
    const { botId } = await params;

    const [currencies, latestSnapshots, firstSnapshots, closedTrades, walletSnapshots] =
      await Promise.all([
        prisma.currency.findMany({
          where: { botId, isActive: true },
        }),
        prisma.$queryRaw<SnapshotRow[]>`
          SELECT DISTINCT ON (ps.currency_id) ps.*
          FROM position_snapshots ps
          INNER JOIN currencies c ON c.id = ps.currency_id
          WHERE c.bot_id = ${botId}
          ORDER BY ps.currency_id, ps.timestamp DESC
        `,
        prisma.$queryRaw<SnapshotRow[]>`
          SELECT DISTINCT ON (ps.currency_id) ps.*
          FROM position_snapshots ps
          INNER JOIN currencies c ON c.id = ps.currency_id
          WHERE c.bot_id = ${botId}
          ORDER BY ps.currency_id, ps.timestamp ASC
        `,
        prisma.trade.findMany({
          where: { status: "CLOSED", currency: { botId } },
          select: { currencyId: true, profitUsd: true, profitPercent: true },
        }),
        prisma.$queryRaw<WalletRow[]>`
          (SELECT * FROM wallet_snapshots WHERE bot_id = ${botId} ORDER BY timestamp ASC LIMIT 1)
          UNION ALL
          (SELECT * FROM wallet_snapshots WHERE bot_id = ${botId} ORDER BY timestamp DESC LIMIT 1)
        `,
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
