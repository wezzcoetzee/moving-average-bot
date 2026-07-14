import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sendDiscordTestNotification } from "@/lib/discord";
import { error as logError } from "@/lib/logger";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse> {
  try {
    const { botId } = await params;

    const bot = await prisma.bot.findUnique({
      where: { id: botId },
      select: { discordWebhookUrl: true },
    });

    if (!bot) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    if (!bot.discordWebhookUrl) {
      return NextResponse.json(
        { success: false, error: "No Discord webhook URL configured" },
        { status: 400 }
      );
    }

    const result = await sendDiscordTestNotification(bot.discordWebhookUrl);
    return NextResponse.json(result);
  } catch (error) {
    logError("Error sending Discord test", error instanceof Error ? error : undefined);
    return NextResponse.json({ success: false, error: "Failed to send test notification" }, { status: 500 });
  }
}
