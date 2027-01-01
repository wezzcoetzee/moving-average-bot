import { NextRequest, NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { error as logError } from "@/lib/logger";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse> {
  try {
    const { botId } = await params;
    const days = parseInt(request.nextUrl.searchParams.get("days") ?? "30") || 30;

    const getCachedHistory = unstable_cache(
      (resolvedBotId: string, resolvedDays: number) => {
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - resolvedDays);

        return db.orm.public.WalletSnapshot
          .where({ botId: resolvedBotId })
          .where((ws) => ws.timestamp.gte(startDate))
          .orderBy((ws) => ws.timestamp.asc())
          .all()
          .toArray();
      },
      ["wallet-history", botId],
      { revalidate: 3600, tags: ["wallet-history"] }
    );

    const snapshots = await getCachedHistory(botId, days);

    return NextResponse.json(snapshots);
  } catch (error) {
    logError("Error fetching wallet history", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch wallet history" }, { status: 500 });
  }
}
