import { prisma } from "./db";
import {
  getCurrentPrice,
  closePosition,
  type AssetPosition,
  type UserCredentials,
} from "./hyperliquid";
import type { TradeResult } from "./trading-types";
import { getAggregatedPnLForTrade } from "./pnl-utils";
import { log, warn } from "./logger";
import { tradeClosedTotal } from "./metrics";

export async function closeExistingPosition(
  symbol: string,
  openTrade: { id: string; entryPrice: number; walletBalance: number; quantity: number; remainingQuantity: number | null; leverage: number } | null,
  currentPosition: AssetPosition,
  currentBalance: number,
  credentials: UserCredentials
): Promise<TradeResult> {
  const closeResult = await closePosition(symbol, credentials);

  if (!closeResult.success) {
    return {
      success: false,
      message: `Failed to close position for ${symbol}`,
      error: closeResult.error,
    };
  }

  const exitPrice = await getCurrentPrice(symbol);

  if (openTrade) {
    const isLong = parseFloat(currentPosition.szi) > 0;
    const remainingQty = openTrade.remainingQuantity ?? openTrade.quantity;

    const priceDiff = isLong
      ? exitPrice - openTrade.entryPrice
      : openTrade.entryPrice - exitPrice;

    const profitUsd = priceDiff * remainingQty;

    if (openTrade.leverage === 0) {
      warn("Zero leverage on trade; skipping P&L calculation", { tradeId: openTrade.id });
    }

    const marginUsed = openTrade.leverage > 0
      ? (openTrade.entryPrice * remainingQty) / openTrade.leverage
      : 0;
    const profitPercent = marginUsed > 0 ? (profitUsd / marginUsed) * 100 : 0;

    await prisma.partialClose.create({
      data: {
        tradeId: openTrade.id,
        quantity: remainingQty,
        exitPrice,
        profitPercent,
        profitUsd,
      },
    });

    const { totalProfitUsd, totalProfitPercent } = await getAggregatedPnLForTrade(openTrade.id);

    await prisma.trade.update({
      where: { id: openTrade.id },
      data: {
        status: "CLOSED",
        remainingQuantity: 0,
        exitPrice,
        profitPercent: totalProfitPercent,
        profitUsd: totalProfitUsd,
        closingBalance: currentBalance,
        closedAt: new Date(),
      },
    });
  }

  const direction = parseFloat(currentPosition.szi) > 0 ? "long" : "short";
  log("Position closed", { symbol, exitPrice, direction });
  tradeClosedTotal.inc({ symbol, direction });

  return {
    success: true,
    message: `Closed ${symbol} position at $${exitPrice.toFixed(2)}`,
  };
}
