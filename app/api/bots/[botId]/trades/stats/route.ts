import { NextRequest, NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getTradingStats } from "@/lib/trading-stats";
import { error as logError } from "@/lib/logger";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse> {
  try {
    const { botId } = await params;

    const getCachedStats = unstable_cache(
      () => getTradingStats(botId),
      ["trading-stats", botId],
      { revalidate: 3600, tags: ["trading-stats"] }
    );

    const stats = await getCachedStats();

    return NextResponse.json(stats);
  } catch (error) {
    logError("Error fetching trading stats", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch trading stats" }, { status: 500 });
  }
}
