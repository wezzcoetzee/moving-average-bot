import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { error as logError } from "@/lib/logger";
import { validateStrategyConfig, STRATEGY, type Strategy } from "@/lib/strategies";
import { parseBoundedNumber, ValidationError } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse> {
  try {
    const { botId } = await params;

    const currencies = await db.orm.public.Currency
      .where({ botId })
      .orderBy((c) => c.symbol.asc())
      .include("trades", (trades) =>
        trades
          .where({ status: "OPEN" })
          .select("id", "type", "status", "atrStopPrice", "atrStopTriggered")
          .limit(1)
      )
      .all();

    return NextResponse.json(currencies);
  } catch (error) {
    logError("Error fetching currencies", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch currencies" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse> {
  try {
    const { botId } = await params;
    const body = await request.json();
    const { symbol, name, strategy, strategyConfig, longLeverage, shortLeverage, marginAllocation, atrTrailingEnabled, atrPeriod, atrMultiplier, atrClosePercent } = body;

    const effectiveStrategy = (strategy ?? STRATEGY.SINGLE_SMA) as Strategy;

    if (!symbol || !name || !strategyConfig) {
      return NextResponse.json(
        { error: "symbol, name, and strategyConfig are required" },
        { status: 400 }
      );
    }

    const validation = validateStrategyConfig(effectiveStrategy, strategyConfig);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const botExists = await db.orm.public.Bot.first({ id: botId });
    if (!botExists) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    const currency = await db.orm.public.Currency.create({
      botId,
      symbol: symbol.toUpperCase(),
      name,
      strategy: effectiveStrategy,
      strategyConfig: strategyConfig,
      longLeverage: longLeverage !== undefined
        ? parseBoundedNumber(longLeverage, { min: 1, max: 25, field: "longLeverage" })
        : 1,
      shortLeverage: shortLeverage !== undefined
        ? parseBoundedNumber(shortLeverage, { min: 1, max: 25, field: "shortLeverage" })
        : 1,
      marginAllocation: marginAllocation !== undefined
        ? parseBoundedNumber(marginAllocation, { min: 0.01, max: 100, field: "marginAllocation" })
        : 100,
      ...(atrTrailingEnabled && {
        atrTrailingEnabled: true,
        atrPeriod: parseInt(atrPeriod),
        atrMultiplier: parseBoundedNumber(atrMultiplier, { min: 0.01, max: 100, field: "atrMultiplier" }),
        atrClosePercent: parseBoundedNumber(atrClosePercent, { min: 0.01, max: 100, field: "atrClosePercent" }),
      }),
    });

    return NextResponse.json(currency, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    logError("Error creating currency", error instanceof Error ? error : undefined);
    if (
      error &&
      typeof error === "object" &&
      "sqlState" in error &&
      error.sqlState === "23505"
    ) {
      return NextResponse.json(
        { error: "Currency with this symbol already exists for this bot" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Failed to create currency" }, { status: 500 });
  }
}
