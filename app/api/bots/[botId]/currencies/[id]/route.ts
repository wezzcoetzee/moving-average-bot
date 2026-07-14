import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { error as logError } from "@/lib/logger";
import { validateStrategyConfig, type Strategy } from "@/lib/strategies";
import { parseBoundedNumber, ValidationError } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ botId: string; id: string }> }
): Promise<NextResponse> {
  try {
    const { botId, id } = await params;

    const currency = await prisma.currency.findFirst({
      where: { id, botId },
      include: {
        trades: {
          orderBy: { openedAt: "desc" },
          take: 10,
        },
      },
    });

    if (!currency) {
      return NextResponse.json({ error: "Currency not found" }, { status: 404 });
    }

    return NextResponse.json(currency);
  } catch (error) {
    logError("Error fetching currency", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch currency" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ botId: string; id: string }> }
): Promise<NextResponse> {
  try {
    const { botId, id } = await params;
    const body = await request.json();

    const existing = await prisma.currency.findFirst({ where: { id, botId } });

    if (!existing) {
      return NextResponse.json({ error: "Currency not found" }, { status: 404 });
    }

    if (body.strategy !== undefined || body.strategyConfig !== undefined) {
      const strategy = (body.strategy ?? existing.strategy) as Strategy;
      const strategyConfig = body.strategyConfig ?? existing.strategyConfig;
      const validation = validateStrategyConfig(strategy, strategyConfig);
      if (!validation.valid) {
        return NextResponse.json({ error: validation.error }, { status: 400 });
      }
    }

    const currency = await prisma.currency.update({
      where: { id },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.strategy !== undefined && { strategy: body.strategy }),
        ...(body.strategyConfig !== undefined && { strategyConfig: body.strategyConfig }),
        ...(body.longLeverage !== undefined && {
          longLeverage: parseBoundedNumber(body.longLeverage, { min: 1, max: 25, field: "longLeverage" }),
        }),
        ...(body.shortLeverage !== undefined && {
          shortLeverage: parseBoundedNumber(body.shortLeverage, { min: 1, max: 25, field: "shortLeverage" }),
        }),
        ...(body.marginAllocation !== undefined && {
          marginAllocation: parseBoundedNumber(body.marginAllocation, { min: 0.01, max: 100, field: "marginAllocation" }),
        }),
        ...(body.isActive !== undefined && { isActive: body.isActive }),
        ...(body.atrTrailingEnabled !== undefined && {
          atrTrailingEnabled: body.atrTrailingEnabled,
        }),
        ...(body.atrPeriod !== undefined && {
          atrPeriod: body.atrPeriod ? parseInt(body.atrPeriod) : null,
        }),
        ...(body.atrMultiplier !== undefined && {
          atrMultiplier: body.atrMultiplier
            ? parseBoundedNumber(body.atrMultiplier, { min: 0.01, max: 100, field: "atrMultiplier" })
            : null,
        }),
        ...(body.atrClosePercent !== undefined && {
          atrClosePercent: body.atrClosePercent
            ? parseBoundedNumber(body.atrClosePercent, { min: 0.01, max: 100, field: "atrClosePercent" })
            : null,
        }),
      },
    });

    return NextResponse.json(currency);
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    logError("Error updating currency", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to update currency" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ botId: string; id: string }> }
): Promise<NextResponse> {
  try {
    const { botId, id } = await params;

    const existing = await prisma.currency.findFirst({ where: { id, botId } });

    if (!existing) {
      return NextResponse.json({ error: "Currency not found" }, { status: 404 });
    }

    await prisma.currency.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    logError("Error deleting currency", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to delete currency" }, { status: 500 });
  }
}
