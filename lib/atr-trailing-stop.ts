import { prisma } from "./db";
import {
  getDailyCandles,
  calculateATR,
  calculateATRStopPrice,
  placeStopOrder,
  cancelOrder,
  checkStopOrderFilled,
  getPosition,
  getCurrentPrice,
  type UserCredentials,
} from "./hyperliquid";
import { getAggregatedPnLForTrade } from "./pnl-utils";
import { info, error as logError } from "./logger";
import { atrStopTriggeredTotal, tradePartialCloseTotal } from "./metrics";

export interface ATRStopResult {
  success: boolean;
  action: "placed" | "updated" | "triggered" | "none" | "error";
  message: string;
  stopPrice?: number;
  orderId?: string;
  error?: string;
}

export interface ATRTriggeredInfo {
  tradeId: string;
  symbol: string;
  triggerPrice: number;
  closedPercent: number;
  profitUsd: number;
  remainingSize: number;
}

interface CurrencyWithATR {
  id: string;
  symbol: string;
  atrTrailingEnabled: boolean;
  atrPeriod: number | null;
  atrMultiplier: number | null;
  atrClosePercent: number | null;
}

interface TradeWithATR {
  id: string;
  type: "LONG" | "SHORT";
  entryPrice: number;
  quantity: number;
  remainingQuantity: number | null;
  extremePrice: number | null;
  atrStopPrice: number | null;
  atrStopOrderId: string | null;
  atrStopTriggered: boolean;
}

export async function processATRTrailingStops(
  botId: string,
  credentials: UserCredentials
): Promise<{
  results: ATRStopResult[];
  triggeredStops: ATRTriggeredInfo[];
}> {
  const results: ATRStopResult[] = [];
  const triggeredStops: ATRTriggeredInfo[] = [];

  const currencies = await prisma.currency.findMany({
    where: {
      botId,
      isActive: true,
      atrTrailingEnabled: true,
    },
  });

  if (currencies.length === 0) {
    return { results, triggeredStops };
  }

  const openTrades = await prisma.trade.findMany({
    where: {
      status: "OPEN",
      currencyId: { in: currencies.map((c) => c.id) },
    },
  });
  const openTradeByCurrencyId = new Map<string, typeof openTrades[number]>();
  for (const trade of openTrades) {
    if (!openTradeByCurrencyId.has(trade.currencyId)) {
      openTradeByCurrencyId.set(trade.currencyId, trade);
    }
  }

  const settled = await Promise.all(
    currencies.map(async (currency): Promise<ATRStopResult> => {
      if (!currency.atrPeriod || !currency.atrMultiplier || !currency.atrClosePercent) {
        return {
          success: false,
          action: "error",
          message: `${currency.symbol}: ATR configuration incomplete`,
          error: "Missing atrPeriod, atrMultiplier, or atrClosePercent",
        };
      }

      const openTrade = openTradeByCurrencyId.get(currency.id);
      if (!openTrade) {
        return {
          success: true,
          action: "none",
          message: `${currency.symbol}: No open trade`,
        };
      }

      return processATRForTrade(
        currency as CurrencyWithATR,
        openTrade as TradeWithATR,
        credentials,
        triggeredStops
      );
    })
  );

  results.push(...settled);

  return { results, triggeredStops };
}

async function processATRForTrade(
  currency: CurrencyWithATR,
  trade: TradeWithATR,
  credentials: UserCredentials,
  triggeredStops: ATRTriggeredInfo[]
): Promise<ATRStopResult> {
  const isLong = trade.type === "LONG";

  if (trade.atrStopTriggered) {
    return {
      success: true,
      action: "none",
      message: `${currency.symbol}: ATR stop already triggered for this trade`,
    };
  }

  if (trade.atrStopOrderId) {
    const filled = await checkStopOrderFilled(
      trade.atrStopOrderId,
      currency.symbol,
      credentials
    );

    if (filled) {
      return await handleTriggeredStop(currency, trade, credentials, triggeredStops);
    }
  }

  const candles = await getDailyCandles(currency.symbol, currency.atrPeriod! + 1);

  if (candles.length < 2) {
    return {
      success: false,
      action: "error",
      message: `${currency.symbol}: Not enough candle data for ATR`,
      error: `Need at least 2 candles, got ${candles.length}`,
    };
  }

  const atr = calculateATR(candles.slice(-currency.atrPeriod! - 1));

  if (atr <= 0) {
    return {
      success: false,
      action: "error",
      message: `${currency.symbol}: Invalid ATR calculation`,
      error: `ATR is ${atr}`,
    };
  }

  // Use the previous completed day's candle (index -2) since cron runs shortly after midnight UTC
  // At 00:05 UTC, candles[length-1] is the new day's incomplete candle
  // candles[length-2] is the fully completed previous day with accurate high/low
  const previousDayCandle = candles[candles.length - 2];
  const currentExtreme = trade.extremePrice ?? trade.entryPrice;

  let newExtreme = currentExtreme;
  if (isLong && previousDayCandle.high > currentExtreme) {
    newExtreme = previousDayCandle.high;
  } else if (!isLong && previousDayCandle.low < currentExtreme) {
    newExtreme = previousDayCandle.low;
  }

  const newStopPrice = calculateATRStopPrice(
    newExtreme,
    atr,
    currency.atrMultiplier!,
    isLong
  );

  const currentStopPrice = trade.atrStopPrice;
  const stopPriceChanged =
    !currentStopPrice || Math.abs(newStopPrice - currentStopPrice) > 0.01;

  const extremeChanged = newExtreme !== currentExtreme;

  if (!stopPriceChanged && !extremeChanged) {
    return {
      success: true,
      action: "none",
      message: `${currency.symbol}: No stop price update needed`,
      stopPrice: currentStopPrice ?? undefined,
    };
  }

  if (trade.atrStopOrderId) {
    const cancelResult = await cancelOrder({
      symbol: currency.symbol,
      orderId: trade.atrStopOrderId,
      credentials,
    });

    if (!cancelResult.success) {
      return {
        success: false,
        action: "error",
        message: `${currency.symbol}: Failed to cancel existing stop order`,
        error: cancelResult.error,
      };
    }
  }

  const remainingQty = trade.remainingQuantity ?? trade.quantity;
  const closeQty = remainingQty * currency.atrClosePercent!;

  const stopResult = await placeStopOrder({
    symbol: currency.symbol,
    triggerPrice: newStopPrice,
    sizeInCoins: closeQty,
    isLong,
    credentials,
  });

  if (!stopResult.success) {
    return {
      success: false,
      action: "error",
      message: `${currency.symbol}: Failed to place stop order`,
      error: stopResult.error,
    };
  }

  await prisma.trade.update({
    where: { id: trade.id },
    data: {
      extremePrice: newExtreme,
      atrStopPrice: newStopPrice,
      atrStopOrderId: stopResult.orderId,
    },
  });

  const action = trade.atrStopOrderId ? "updated" : "placed";

  info(`ATR stop ${action}`, {
    symbol: currency.symbol,
    stopPrice: newStopPrice,
    extremePrice: newExtreme,
    orderId: stopResult.orderId,
  });

  return {
    success: true,
    action,
    message: `${currency.symbol}: Stop ${action} at $${newStopPrice.toFixed(2)} (extreme: $${newExtreme.toFixed(2)})`,
    stopPrice: newStopPrice,
    orderId: stopResult.orderId,
  };
}

async function handleTriggeredStop(
  currency: CurrencyWithATR,
  trade: TradeWithATR,
  credentials: UserCredentials,
  triggeredStops: ATRTriggeredInfo[]
): Promise<ATRStopResult> {
  const currentPrice = await getCurrentPrice(currency.symbol);
  const position = await getPosition(currency.symbol, credentials);

  const remainingQty = trade.remainingQuantity ?? trade.quantity;
  const closedQty = remainingQty * currency.atrClosePercent!;
  const newRemainingQty = remainingQty - closedQty;

  const isLong = trade.type === "LONG";
  const priceDiff = isLong
    ? currentPrice - trade.entryPrice
    : trade.entryPrice - currentPrice;
  const profitUsd = priceDiff * closedQty;

  await prisma.partialClose.create({
    data: {
      tradeId: trade.id,
      quantity: closedQty,
      exitPrice: currentPrice,
      profitPercent: (priceDiff / trade.entryPrice) * 100,
      profitUsd,
      isAtrStop: true,
    },
  });

  const updateData: Record<string, unknown> = {
    remainingQuantity: newRemainingQty,
    atrStopOrderId: null,
    atrStopTriggered: true,
  };

  if (newRemainingQty <= 0 || !position || parseFloat(position.szi) === 0) {
    const { totalProfitUsd, totalProfitPercent } = await getAggregatedPnLForTrade(trade.id);

    updateData.status = "CLOSED";
    updateData.exitPrice = currentPrice;
    updateData.profitPercent = totalProfitPercent;
    updateData.profitUsd = totalProfitUsd;
    updateData.closedAt = new Date();
  }

  await prisma.trade.update({
    where: { id: trade.id },
    data: updateData,
  });

  info("ATR stop triggered", {
    symbol: currency.symbol,
    exitPrice: currentPrice,
    closedPercent: currency.atrClosePercent! * 100,
    profitUsd,
    remainingQty: newRemainingQty,
  });
  atrStopTriggeredTotal.inc({ symbol: currency.symbol });
  tradePartialCloseTotal.inc({ symbol: currency.symbol });

  triggeredStops.push({
    tradeId: trade.id,
    symbol: currency.symbol,
    triggerPrice: currentPrice,
    closedPercent: currency.atrClosePercent! * 100,
    profitUsd,
    remainingSize: newRemainingQty,
  });

  return {
    success: true,
    action: "triggered",
    message: `${currency.symbol}: Stop triggered at $${currentPrice.toFixed(2)}, closed ${(currency.atrClosePercent! * 100).toFixed(0)}%`,
    stopPrice: currentPrice,
  };
}

export async function placeInitialATRStop(
  currency: CurrencyWithATR,
  trade: TradeWithATR,
  credentials: UserCredentials
): Promise<ATRStopResult> {
  if (!currency.atrPeriod || !currency.atrMultiplier || !currency.atrClosePercent) {
    return {
      success: false,
      action: "error",
      message: `${currency.symbol}: ATR configuration incomplete`,
      error: "Missing atrPeriod, atrMultiplier, or atrClosePercent",
    };
  }

  const candles = await getDailyCandles(currency.symbol, currency.atrPeriod + 1);

  if (candles.length < 2) {
    return {
      success: false,
      action: "error",
      message: `${currency.symbol}: Not enough candle data for ATR`,
      error: `Need at least 2 candles, got ${candles.length}`,
    };
  }

  const atr = calculateATR(candles.slice(-currency.atrPeriod - 1));

  if (atr <= 0) {
    return {
      success: false,
      action: "error",
      message: `${currency.symbol}: Invalid ATR calculation`,
      error: `ATR is ${atr}`,
    };
  }

  const isLong = trade.type === "LONG";
  const extremePrice = trade.entryPrice;
  const stopPrice = calculateATRStopPrice(extremePrice, atr, currency.atrMultiplier, isLong);

  const remainingQty = trade.remainingQuantity ?? trade.quantity;
  const closeQty = remainingQty * currency.atrClosePercent;

  const stopResult = await placeStopOrder({
    symbol: currency.symbol,
    triggerPrice: stopPrice,
    sizeInCoins: closeQty,
    isLong,
    credentials,
  });

  if (!stopResult.success) {
    logError("Failed to place initial ATR stop", new Error(stopResult.error ?? "Unknown error"), { symbol: currency.symbol });
    return {
      success: false,
      action: "error",
      message: `${currency.symbol}: Failed to place initial stop order`,
      error: stopResult.error,
    };
  }

  await prisma.trade.update({
    where: { id: trade.id },
    data: {
      extremePrice,
      atrStopPrice: stopPrice,
      atrStopOrderId: stopResult.orderId,
    },
  });

  info("Initial ATR stop placed", {
    symbol: currency.symbol,
    stopPrice,
    extremePrice,
    orderId: stopResult.orderId,
  });

  return {
    success: true,
    action: "placed",
    message: `${currency.symbol}: Initial stop placed at $${stopPrice.toFixed(2)}`,
    stopPrice,
    orderId: stopResult.orderId,
  };
}

export async function cancelATRStopForTrade(
  symbol: string,
  tradeId: string,
  credentials: UserCredentials
): Promise<{ success: boolean; error?: string }> {
  const trade = await prisma.trade.findUnique({
    where: { id: tradeId },
    select: { atrStopOrderId: true },
  });

  if (!trade?.atrStopOrderId) {
    return { success: true };
  }

  const result = await cancelOrder({
    symbol,
    orderId: trade.atrStopOrderId,
    credentials,
  });

  if (result.success) {
    await prisma.trade.update({
      where: { id: tradeId },
      data: { atrStopOrderId: null },
    });
  }

  return result;
}

export async function clearExtremeForDirectionChange(
  tradeId: string
): Promise<void> {
  await prisma.trade.update({
    where: { id: tradeId },
    data: {
      extremePrice: null,
      atrStopPrice: null,
      atrStopOrderId: null,
    },
  });
}
