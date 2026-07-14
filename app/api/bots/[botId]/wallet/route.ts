import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCredentialsFromBot, getUserState } from "@/lib/hyperliquid";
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

    if (!bot.encryptedKey) {
      return NextResponse.json({ configured: false });
    }

    const credentials = getCredentialsFromBot(bot);

    try {
      const state = await getUserState(credentials);

      if (!state) {
        throw new Error("No user state returned from Hyperliquid");
      }

      const balance = parseFloat(state.marginSummary.accountValue);

      const positions = state.assetPositions
        .filter((p) => parseFloat(p.position.szi) !== 0)
        .map((p) => ({
          coin: p.position.coin,
          size: parseFloat(p.position.szi),
          entryPrice: parseFloat(p.position.entryPx),
          positionValue: parseFloat(p.position.positionValue),
          unrealizedPnl: parseFloat(p.position.unrealizedPnl),
          leverage: p.position.leverage,
        }));

      return NextResponse.json({
        configured: true,
        balance,
        positions,
        walletAddress: credentials.walletAddress,
      });
    } catch (fetchError) {
      logError("Error fetching wallet balances", fetchError instanceof Error ? fetchError : undefined);
      return NextResponse.json({
        configured: true,
        walletAddress: credentials.walletAddress,
        balance: null,
        positions: [],
        error: "Unable to fetch wallet balances",
      });
    }
  } catch (error) {
    logError("Error fetching wallet info", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch wallet info" }, { status: 500 });
  }
}
