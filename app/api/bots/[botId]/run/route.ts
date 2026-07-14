import { NextRequest, NextResponse } from "next/server";
import { runTradingBot } from "@/lib/trading-bot";
import { error as logError } from "@/lib/logger";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse> {
  try {
    const { botId } = await params;

    const result = await runTradingBot(botId);

    return NextResponse.json({ success: true, result });
  } catch (error) {
    logError("Error running trading bot", error instanceof Error ? error : undefined);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
