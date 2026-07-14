import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentPrice as getHyperliquidPrice,
  getHistoricalPrices,
  calculateSMA,
} from "@/lib/hyperliquid";
import { error as logError } from "@/lib/logger";
import { STRATEGY } from "@/lib/strategies";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ symbol: string }> }
) {
  try {
    const { symbol } = await params;
    const searchParams = request.nextUrl.searchParams;
    const strategy = searchParams.get("strategy") ?? STRATEGY.SINGLE_SMA;
    const maPeriod = Math.max(1, parseInt(searchParams.get("ma") ?? "200") || 200);
    const fastPeriod = parseInt(searchParams.get("fastPeriod") ?? "0") || 0;
    const slowPeriod = parseInt(searchParams.get("slowPeriod") ?? "0") || 0;

    const fetchPeriod = strategy === STRATEGY.SMA_CROSSOVER ? slowPeriod : maPeriod;

    const currentPrice = await getHyperliquidPrice(symbol.toUpperCase());
    const historicalPrices = await getHistoricalPrices(symbol.toUpperCase(), fetchPeriod);
    const pricesExcludingToday = historicalPrices.slice(0, -1);

    let movingAverageData: Record<string, number>;
    let isAboveMA: boolean;

    if (strategy === STRATEGY.SMA_CROSSOVER && fastPeriod > 0 && slowPeriod > 0) {
      const fastSma = calculateSMA(pricesExcludingToday.slice(-fastPeriod));
      const slowSma = calculateSMA(pricesExcludingToday);
      movingAverageData = { fast: fastSma, slow: slowSma };
      isAboveMA = fastSma > slowSma;
    } else {
      const movingAverage = calculateSMA(pricesExcludingToday);
      movingAverageData = { value: movingAverage };
      isAboveMA = currentPrice > movingAverageData.value;
    }

    const yesterdayClose = historicalPrices.length >= 2
      ? historicalPrices[historicalPrices.length - 2]
      : historicalPrices[historicalPrices.length - 1];
    const priceChange24h = yesterdayClose && yesterdayClose > 0
      ? ((currentPrice - yesterdayClose) / yesterdayClose) * 100
      : 0;

    return NextResponse.json({
      symbol: symbol.toUpperCase(),
      currentPrice,
      movingAverageData,
      strategy,
      priceChange24h,
      isAboveMA,
      historicalPrices: historicalPrices.slice(-30),
    });
  } catch (error) {
    logError("Error fetching price", error instanceof Error ? error : undefined);
    return NextResponse.json(
      { error: "Failed to fetch price" },
      { status: 500 }
    );
  }
}

