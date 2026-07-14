import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentPrice } from "@/lib/hyperliquid";
import { error as logError } from "@/lib/logger";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse> {
  try {
    const { botId } = await params;

    const trades = await prisma.trade.findMany({
      where: {
        status: "OPEN",
        currency: { botId },
      },
      include: {
        currency: true,
        partialCloses: {
          orderBy: { closedAt: "asc" },
        },
      },
      orderBy: { openedAt: "desc" },
    });

    if (trades.length === 0) {
      return NextResponse.json([]);
    }

    const uniqueSymbols = [...new Set(trades.map((t) => t.currency.symbol))];

    const priceResults = await Promise.allSettled(
      uniqueSymbols.map(async (symbol) => ({
        symbol,
        price: await getCurrentPrice(symbol),
      }))
    );

    const prices: Record<string, number> = {};
    for (const result of priceResults) {
      if (result.status === "fulfilled") {
        prices[result.value.symbol] = result.value.price;
      }
    }

    const tradesWithPnl = trades.map((trade) => {
      const currentPrice = prices[trade.currency.symbol];

      if (currentPrice === undefined) {
        return {
          ...trade,
          currentPrice: null,
          unrealizedPnlUsd: null,
          unrealizedPnlPercent: null,
          priceError: `Failed to fetch price for ${trade.currency.symbol}`,
        };
      }

      const remainingQty = trade.remainingQuantity ?? trade.quantity;
      const isLong = trade.type === "LONG";

      const priceDiff = isLong
        ? currentPrice - trade.entryPrice
        : trade.entryPrice - currentPrice;

      const unrealizedPnlUsd = priceDiff * remainingQty;
      const marginUsed = (trade.entryPrice * remainingQty) / trade.leverage;
      const unrealizedPnlPercent = marginUsed > 0 ? (unrealizedPnlUsd / marginUsed) * 100 : 0;

      return {
        ...trade,
        currentPrice,
        unrealizedPnlUsd,
        unrealizedPnlPercent,
      };
    });

    return NextResponse.json(tradesWithPnl);
  } catch (error) {
    logError("Error fetching open trades", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch open trades" }, { status: 500 });
  }
}
