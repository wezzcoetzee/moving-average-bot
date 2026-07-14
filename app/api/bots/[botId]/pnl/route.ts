import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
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

    const bot = await prisma.bot.findUnique({ where: { id: botId } });

    if (!bot) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    const [closedTradesAgg, partialClosesAgg] = await Promise.all([
      prisma.trade.aggregate({
        where: { status: "CLOSED", currency: { botId } },
        _sum: { profitUsd: true },
      }),
      prisma.partialClose.aggregate({
        where: { trade: { status: "OPEN", currency: { botId } } },
        _sum: { profitUsd: true },
      }),
    ]);

    const realizedPnl =
      (closedTradesAgg._sum.profitUsd ?? 0) +
      (partialClosesAgg._sum.profitUsd ?? 0);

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
