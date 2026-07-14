import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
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

    const trades = await prisma.trade.findMany({
      where: {
        ...(status && { status }),
        ...(currencyId && { currencyId }),
        currency: { botId },
      },
      include: {
        currency: true,
        partialCloses: {
          orderBy: { closedAt: "asc" },
        },
      },
      orderBy: { openedAt: "desc" },
      take: limit,
    });

    return NextResponse.json(trades);
  } catch (error) {
    logError("Error fetching trades", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch trades" }, { status: 500 });
  }
}
