import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCredentialsFromBot } from "@/lib/hyperliquid";
import { validateDiscordWebhookUrl } from "@/lib/discord";
import { error as logError } from "@/lib/logger";
import { parseBoundedNumber, ValidationError } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse> {
  try {
    const { botId } = await params;

    const bot = await prisma.bot.findUnique({ where: { id: botId } });

    if (!bot) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    const credentials = getCredentialsFromBot(bot);
    const { encryptedKey: _encryptedKey, ...rest } = bot;

    return NextResponse.json({ ...rest, walletAddress: credentials.walletAddress });
  } catch (error) {
    logError("Error fetching bot", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch bot" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse> {
  try {
    const { botId } = await params;
    const body = await request.json();

    const existing = await prisma.bot.findUnique({ where: { id: botId } });

    if (!existing) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    if (body.maxLeverage !== undefined) {
      parseBoundedNumber(body.maxLeverage, {
        min: 1,
        max: 25,
        field: "maxLeverage",
      });
    }

    if (body.discordWebhookUrl) {
      try {
        validateDiscordWebhookUrl(body.discordWebhookUrl);
      } catch (err) {
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Invalid webhook URL" },
          { status: 400 }
        );
      }
    }

    const bot = await prisma.bot.update({
      where: { id: botId },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.maxLeverage !== undefined && {
          maxLeverage: parseBoundedNumber(body.maxLeverage, { min: 1, max: 25, field: "maxLeverage" }),
        }),
        ...(body.isEnabled !== undefined && { isEnabled: body.isEnabled }),
        ...(body.discordWebhookUrl !== undefined && { discordWebhookUrl: body.discordWebhookUrl || null }),
        ...(body.discordNotifyOnRun !== undefined && { discordNotifyOnRun: body.discordNotifyOnRun }),
      },
    });

    const credentials = getCredentialsFromBot(bot);
    const { encryptedKey: _encryptedKey, ...rest } = bot;

    return NextResponse.json({ ...rest, walletAddress: credentials.walletAddress });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    logError("Error updating bot", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to update bot" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ botId: string }> }
): Promise<NextResponse> {
  try {
    const { botId } = await params;

    const existing = await prisma.bot.findUnique({ where: { id: botId } });

    if (!existing) {
      return NextResponse.json({ error: "Bot not found" }, { status: 404 });
    }

    await prisma.bot.delete({ where: { id: botId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    logError("Error deleting bot", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to delete bot" }, { status: 500 });
  }
}
