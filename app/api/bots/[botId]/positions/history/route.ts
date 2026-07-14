import { NextRequest, NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { error as logError } from "@/lib/logger";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse> {
  try {
    const { botId } = await params;
    const searchParams = request.nextUrl.searchParams;
    const currencyId = searchParams.get("currencyId");
    const days = parseInt(searchParams.get("days") ?? "30") || 30;

    const getCachedHistory = unstable_cache(
      (resolvedBotId: string, resolvedDays: number, resolvedCurrencyId: string | null) => {
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - resolvedDays);

        return prisma.positionSnapshot.findMany({
          where: {
            currency: { botId: resolvedBotId },
            ...(resolvedCurrencyId && { currencyId: resolvedCurrencyId }),
            timestamp: { gte: startDate },
          },
          include: {
            currency: {
              select: { symbol: true, name: true },
            },
          },
          orderBy: { timestamp: "asc" },
        });
      },
      ["position-history", botId],
      { revalidate: 3600, tags: ["position-history"] }
    );

    const snapshots = await getCachedHistory(botId, days, currencyId);

    return NextResponse.json(snapshots);
  } catch (error) {
    logError("Error fetching position history", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch position history" }, { status: 500 });
  }
}
