import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentPrice } from "@/lib/hyperliquid";
import { error as logError } from "@/lib/logger";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ botId: string; id: string }> }
): Promise<NextResponse> {
  try {
    const { botId, id } = await params;

    const trade = await prisma.trade.findFirst({
      where: { id, currency: { botId } },
      include: {
        currency: true,
        partialCloses: {
          orderBy: { closedAt: "desc" },
        },
      },
    });

    if (!trade) {
      return NextResponse.json({ error: "Trade not found" }, { status: 404 });
    }

    if (trade.status !== "OPEN") {
      return NextResponse.json(trade);
    }

    try {
      const currentPrice = await getCurrentPrice(trade.currency.symbol);
      const remainingQty = trade.remainingQuantity ?? trade.quantity;
      const isLong = trade.type === "LONG";

      const priceDiff = isLong
        ? currentPrice - trade.entryPrice
        : trade.entryPrice - currentPrice;

      const unrealizedPnlUsd = priceDiff * remainingQty;
      const marginUsed = (trade.entryPrice * remainingQty) / trade.leverage;
      const unrealizedPnlPercent = marginUsed > 0 ? (unrealizedPnlUsd / marginUsed) * 100 : 0;

      return NextResponse.json({
        ...trade,
        currentPrice,
        unrealizedPnlUsd,
        unrealizedPnlPercent,
      });
    } catch {
      return NextResponse.json({
        ...trade,
        currentPrice: null,
        unrealizedPnlUsd: null,
        unrealizedPnlPercent: null,
        priceError: `Failed to fetch price for ${trade.currency.symbol}`,
      });
    }
  } catch (error) {
    logError("Error fetching trade", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch trade" }, { status: 500 });
  }
}
