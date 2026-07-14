import { NextRequest, NextResponse } from "next/server";
import {
  closePosition,
  closePartialPosition,
  isWalletConfigured,
  getUserState,
  getCredentialsFromBot,
  getPosition,
  getCurrentPrice,
  getMinOrderSize,
  type UserCredentials,
} from "@/lib/hyperliquid";
import { prisma } from "@/lib/db";
import { sendDiscordPartialCloseNotification } from "@/lib/discord";
import { error as logError } from "@/lib/logger";

type ClosePercentage = 10 | 25 | 50 | 100;

interface ClosePositionRequest {
  symbol?: string;
  tradeId?: string;
  percentage?: ClosePercentage;
}

interface PartialCloseResult {
  id: string;
  quantity: number;
  exitPrice: number;
  profitPercent: number | null;
  profitUsd: number | null;
  closedAt: Date;
}

interface ClosePositionResponse {
  success: boolean;
  message: string;
  partialClose?: PartialCloseResult;
  trade?: {
    id: string;
    remainingQuantity: number;
    status: string;
  };
  forcedFullClose?: boolean;
  error?: string;
}

type CloseAllResponse = {
  message: string;
  closed: Array<{ symbol: string; success: boolean; error?: string }>;
};

function isValidPercentage(value: unknown): value is ClosePercentage {
  return value === 10 || value === 25 || value === 50 || value === 100;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse<ClosePositionResponse | CloseAllResponse | { error: string }>> {
  try {
    const { botId } = await params;

    const bot = await prisma.bot.findUnique({ where: { id: botId } });

    if (!bot) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    const credentials = getCredentialsFromBot(bot);

    if (!isWalletConfigured(credentials)) {
      return NextResponse.json({ error: "Wallet not configured" }, { status: 400 });
    }

    const body: ClosePositionRequest = await request.json().catch(() => ({}));
    const { symbol, tradeId, percentage = 100 } = body;

    if (!isValidPercentage(percentage)) {
      return NextResponse.json(
        { error: "Invalid percentage. Must be 10, 25, 50, or 100" },
        { status: 400 }
      );
    }

    if (tradeId) {
      return handleTradeClose(tradeId, percentage, credentials, botId);
    }

    if (symbol) {
      return handleSymbolClose(symbol, percentage, credentials, botId);
    }

    return handleCloseAll(credentials, botId);
  } catch (error) {
    logError("Error closing positions", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to close positions" }, { status: 500 });
  }
}

async function handleTradeClose(
  tradeId: string,
  percentage: ClosePercentage,
  credentials: UserCredentials,
  botId: string
): Promise<NextResponse<ClosePositionResponse>> {
  const trade = await prisma.trade.findFirst({
    where: {
      id: tradeId,
      status: "OPEN",
      currency: { botId },
    },
    include: { currency: true },
  });

  if (!trade) {
    return NextResponse.json(
      { success: false, message: "Trade not found or already closed", error: "Trade not found" },
      { status: 404 }
    );
  }

  const symbol = trade.currency.symbol;
  const position = await getPosition(symbol, credentials);

  if (!position) {
    return NextResponse.json(
      { success: false, message: "No position found on exchange", error: "Position not found" },
      { status: 404 }
    );
  }

  const remainingQty = trade.remainingQuantity ?? trade.quantity;
  const quantityToClose = remainingQty * (percentage / 100);
  const remainingAfterClose = remainingQty - quantityToClose;

  const minOrderSize = await getMinOrderSize(symbol);
  let forcedFullClose = false;
  let actualQuantityToClose = quantityToClose;
  let actualPercentage = percentage;

  if (remainingAfterClose > 0 && remainingAfterClose < minOrderSize) {
    forcedFullClose = true;
    actualQuantityToClose = remainingQty;
    actualPercentage = 100;
  }

  const currentPrice = await getCurrentPrice(symbol);
  const result =
    actualPercentage === 100
      ? await closePosition(symbol, credentials)
      : await closePartialPosition(symbol, actualQuantityToClose, credentials);

  if (!result.success) {
    return NextResponse.json(
      { success: false, message: result.error || "Failed to close position", error: result.error },
      { status: 500 }
    );
  }

  const exitPrice = currentPrice;
  const profitPercent =
    trade.type === "LONG"
      ? ((exitPrice - trade.entryPrice) / trade.entryPrice) * 100 * trade.leverage
      : ((trade.entryPrice - exitPrice) / trade.entryPrice) * 100 * trade.leverage;
  const profitUsd = (profitPercent / 100) * (trade.entryPrice * actualQuantityToClose);

  const partialClose = await prisma.partialClose.create({
    data: {
      tradeId: trade.id,
      quantity: actualQuantityToClose,
      exitPrice,
      profitPercent,
      profitUsd,
    },
  });

  const newRemainingQuantity = remainingQty - actualQuantityToClose;
  const isFullyClosed = newRemainingQuantity <= 0 || actualPercentage === 100;

  const updatedTrade = await prisma.trade.update({
    where: { id: trade.id },
    data: {
      remainingQuantity: isFullyClosed ? 0 : newRemainingQuantity,
      status: isFullyClosed ? "CLOSED" : "OPEN",
      closedAt: isFullyClosed ? new Date() : undefined,
      exitPrice: isFullyClosed ? exitPrice : undefined,
      profitPercent: isFullyClosed ? await calculateTotalProfitPercent(trade.id) : undefined,
      profitUsd: isFullyClosed ? await calculateTotalProfitUsd(trade.id) : undefined,
    },
  });

  const notificationData = {
    symbol,
    percentage: actualPercentage,
    quantityClosed: actualQuantityToClose,
    exitPrice,
    profitUsd,
    profitPercent,
    remainingQuantity: isFullyClosed ? 0 : newRemainingQuantity,
    forcedFullClose,
  };

  const botForDiscord = await prisma.bot.findUnique({ where: { id: botId }, select: { discordWebhookUrl: true, discordNotifyOnRun: true, name: true } });
  let discordError: string | undefined;
  if (botForDiscord?.discordWebhookUrl && botForDiscord.discordNotifyOnRun) {
    try {
      await sendDiscordPartialCloseNotification(botForDiscord.discordWebhookUrl, notificationData, botForDiscord.name);
    } catch (err) {
      logError("Failed to send Discord partial close notification", err instanceof Error ? err : undefined);
      discordError = err instanceof Error ? err.message : "Unknown error";
    }
  }

  return NextResponse.json({
    success: true,
    message: forcedFullClose
      ? "Position fully closed (remaining would be below minimum)"
      : `Closed ${actualPercentage}% of position`,
    ...(discordError && { discordNotificationError: discordError }),
    partialClose: {
      id: partialClose.id,
      quantity: partialClose.quantity,
      exitPrice: partialClose.exitPrice,
      profitPercent: partialClose.profitPercent,
      profitUsd: partialClose.profitUsd,
      closedAt: partialClose.closedAt,
    },
    trade: {
      id: updatedTrade.id,
      remainingQuantity: updatedTrade.remainingQuantity ?? 0,
      status: updatedTrade.status,
    },
    forcedFullClose,
  });
}

async function handleSymbolClose(
  symbol: string,
  percentage: ClosePercentage,
  credentials: UserCredentials,
  botId: string
): Promise<NextResponse<ClosePositionResponse>> {
  const trade = await prisma.trade.findFirst({
    where: {
      currency: { symbol, botId },
      status: "OPEN",
    },
    include: { currency: true },
    orderBy: { openedAt: "desc" },
  });

  if (trade) {
    return handleTradeClose(trade.id, percentage, credentials, botId);
  }

  if (percentage !== 100) {
    return NextResponse.json(
      { success: false, message: "No trade record found for partial close", error: "Trade not found" },
      { status: 404 }
    );
  }

  const result = await closePosition(symbol, credentials);

  if (!result.success) {
    return NextResponse.json(
      { success: false, message: result.error || "Failed to close position", error: result.error },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true, message: `Closed position for ${symbol}` });
}

async function handleCloseAll(
  credentials: UserCredentials,
  botId: string
): Promise<NextResponse<CloseAllResponse | { error: string }>> {
  const state = await getUserState(credentials);
  if (!state) {
    return NextResponse.json({ error: "Failed to get user state", closed: [] }, { status: 500 });
  }

  const openPositions = state.assetPositions.filter(
    (p) => parseFloat(p.position.szi) !== 0
  );

  if (openPositions.length === 0) {
    return NextResponse.json({ message: "No open positions to close", closed: [] });
  }

  const results: Array<{ symbol: string; success: boolean; error?: string }> = [];

  for (const pos of openPositions) {
    const coinSymbol = pos.position.coin;
    const result = await closePosition(coinSymbol, credentials);

    if (result.success) {
      const currentPrice = parseFloat(pos.position.entryPx);
      const openTrade = await prisma.trade.findFirst({
        where: {
          currency: { symbol: coinSymbol, botId },
          status: "OPEN",
        },
        orderBy: { openedAt: "desc" },
      });

      if (openTrade) {
        const exitPrice = currentPrice;
        const remainingQty = openTrade.remainingQuantity ?? openTrade.quantity;

        const profitPercent =
          openTrade.type === "LONG"
            ? ((exitPrice - openTrade.entryPrice) / openTrade.entryPrice) * 100 * openTrade.leverage
            : ((openTrade.entryPrice - exitPrice) / openTrade.entryPrice) * 100 * openTrade.leverage;
        const profitUsd = (profitPercent / 100) * (openTrade.entryPrice * remainingQty);

        await prisma.partialClose.create({
          data: {
            tradeId: openTrade.id,
            quantity: remainingQty,
            exitPrice,
            profitPercent,
            profitUsd,
          },
        });

        await prisma.trade.update({
          where: { id: openTrade.id },
          data: {
            status: "CLOSED",
            remainingQuantity: 0,
            exitPrice,
            profitPercent: await calculateTotalProfitPercent(openTrade.id),
            profitUsd: await calculateTotalProfitUsd(openTrade.id),
            closedAt: new Date(),
          },
        });
      }

      results.push({ symbol: coinSymbol, success: true });
    } else {
      results.push({ symbol: coinSymbol, success: false, error: result.error });
    }
  }

  const successCount = results.filter((r) => r.success).length;
  const failCount = results.filter((r) => !r.success).length;

  return NextResponse.json({
    message: `Closed ${successCount} position(s)${failCount > 0 ? `, ${failCount} failed` : ""}`,
    closed: results,
  });
}

async function calculateTotalProfitUsd(tradeId: string): Promise<number> {
  const partialCloses = await prisma.partialClose.findMany({
    where: { tradeId },
    select: { profitUsd: true },
  });
  return partialCloses.reduce((sum, pc) => sum + (pc.profitUsd ?? 0), 0);
}

async function calculateTotalProfitPercent(tradeId: string): Promise<number> {
  const trade = await prisma.trade.findUnique({
    where: { id: tradeId },
    include: { partialCloses: true },
  });

  if (!trade || trade.partialCloses.length === 0) {
    return 0;
  }

  let totalWeightedProfit = 0;
  let totalQuantity = 0;

  for (const pc of trade.partialCloses) {
    if (pc.profitPercent !== null) {
      totalWeightedProfit += pc.profitPercent * pc.quantity;
      totalQuantity += pc.quantity;
    }
  }

  return totalQuantity > 0 ? totalWeightedProfit / totalQuantity : 0;
}
