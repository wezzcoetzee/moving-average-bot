import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { runAllEnabledBots } from "@/lib/trading-bot";
import { info, error as logError } from "@/lib/logger";

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    info("Running scheduled trading bots");
    const results = await runAllEnabledBots();

    info("All bot runs completed", { botCount: results.length });

    revalidateTag("wallet-history", "max");
    revalidateTag("position-history", "max");
    revalidateTag("trading-stats", "max");

    return NextResponse.json({
      success: true,
      results,
    });
  } catch (error) {
    logError("Error running scheduled bots", error instanceof Error ? error : undefined);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
