import { NextRequest, NextResponse } from "next/server";
import { optionalFilters } from "@prisma/orm-postgres/orm-client";
import { db } from "@/lib/db";
import { error as logError } from "@/lib/logger";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse> {
  try {
    const { botId } = await params;
    const searchParams = request.nextUrl.searchParams;
    const statusParam = searchParams.get("status");
    const currencyId = searchParams.get("currencyId");
    const limitParam = searchParams.get("limit");

    const validStatuses = ["OPEN", "CLOSED", "CANCELLED"] as const;
    const status =
      statusParam && validStatuses.includes(statusParam as (typeof validStatuses)[number])
        ? (statusParam as (typeof validStatuses)[number])
        : undefined;
    const limit = Math.max(1, parseInt(limitParam ?? "50") || 50);

    const trades = await db.orm.public.Trade
      .where((t) => t.currency.some({ botId }))
      .with(optionalFilters({ status, currencyId: currencyId ?? undefined }))
      .include("currency")
      .include("partialCloses", (pc) => pc.orderBy((p) => p.closedAt.asc()))
      .orderBy((t) => t.openedAt.desc())
      .limit(limit)
      .all();

    return NextResponse.json(trades);
  } catch (error) {
    logError("Error fetching trades", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch trades" }, { status: 500 });
  }
}
