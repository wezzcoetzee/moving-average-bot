import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { runAllEnabledBots } from "@/lib/trading-bot";
import { info, error as logError } from "@/lib/logger";

export async function POST(): Promise<NextResponse> {
  try {
    info("Running all enabled bots (manual trigger)");
    const results = await runAllEnabledBots();

    info("All bot runs completed", { botCount: results.length });

    revalidateTag("wallet-history", "max");
    revalidateTag("position-history", "max");
    revalidateTag("trading-stats", "max");

    return NextResponse.json({ success: true, results });
  } catch (error) {
    logError("Error running all bots", error instanceof Error ? error : undefined);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
