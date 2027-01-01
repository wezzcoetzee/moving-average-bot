import { NextRequest, NextResponse } from "next/server";
import { and } from "@prisma/orm-postgres/orm-client";
import { db } from "@/lib/db";
import {
  getCredentialsFromBot,
  getUserState,
} from "@/lib/hyperliquid";
import { error as logError } from "@/lib/logger";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse> {
  try {
    const { botId } = await params;

    const bot = await db.orm.public.Bot.first({ id: botId });

    if (!bot) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    const [closedTradesAgg, partialClosesAgg] = await Promise.all([
      db.orm.public.Trade
        .where({ status: "CLOSED" })
        .where((t) => t.currency.some({ botId }))
        .aggregate((agg) => ({ profitUsd: agg.sum("profitUsd") })),
      db.orm.public.PartialClose
        .where((pc) =>
          pc.trade.some((t) => and(t.status.eq("OPEN"), t.currency.some({ botId })))
        )
        .aggregate((agg) => ({ profitUsd: agg.sum("profitUsd") })),
    ]);

    const realizedPnl =
      (closedTradesAgg.profitUsd ?? 0) +
      (partialClosesAgg.profitUsd ?? 0);

    const credentials = getCredentialsFromBot(bot);
    const state = await getUserState(credentials);

    const unrealizedPnl = state
      ? state.assetPositions.reduce(
          (sum, p) => sum + parseFloat(p.position.unrealizedPnl),
          0
        )
      : 0;

    return NextResponse.json({
      realizedPnl,
      unrealizedPnl,
      totalPnl: realizedPnl + unrealizedPnl,
    });
  } catch (error) {
    logError("Error fetching PnL", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch PnL" }, { status: 500 });
  }
}
