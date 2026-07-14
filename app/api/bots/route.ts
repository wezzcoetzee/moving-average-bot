import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCredentialsFromBot } from "@/lib/hyperliquid";
import { encrypt } from "@/lib/encryption";
import { privateKeyToAccount } from "viem/accounts";
import { error as logError } from "@/lib/logger";
import { parseBoundedNumber, ValidationError } from "@/lib/validation";

export async function GET(): Promise<NextResponse> {
  try {
    const bots = await prisma.bot.findMany({
      orderBy: { createdAt: "asc" },
    });

    const botsWithAddress = bots.map((bot) => {
      const credentials = getCredentialsFromBot(bot);
      const { encryptedKey: _encryptedKey, ...rest } = bot;
      return { ...rest, walletAddress: credentials.walletAddress };
    });

    return NextResponse.json(botsWithAddress);
  } catch (error) {
    logError("Error fetching bots", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch bots" }, { status: 500 });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const { name, privateKey, maxLeverage } = body;

    if (!name || !privateKey) {
      return NextResponse.json(
        { error: "name and privateKey are required" },
        { status: 400 }
      );
    }

    let walletAddress: string;
    try {
      const account = privateKeyToAccount(privateKey as `0x${string}`);
      walletAddress = account.address;
    } catch {
      return NextResponse.json(
        { error: "Invalid private key" },
        { status: 400 }
      );
    }

    const encryptedKey = encrypt(privateKey);

    const parsedMaxLeverage =
      maxLeverage !== undefined
        ? parseBoundedNumber(maxLeverage, { min: 1, max: 25, field: "maxLeverage" })
        : undefined;

    const bot = await prisma.bot.create({
      data: {
        name,
        encryptedKey,
        ...(parsedMaxLeverage !== undefined && { maxLeverage: parsedMaxLeverage }),
      },
    });

    const { encryptedKey: _encryptedKey, ...rest } = bot;

    return NextResponse.json({ ...rest, walletAddress }, { status: 201 });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    logError("Error creating bot", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to create bot" }, { status: 500 });
  }
}
