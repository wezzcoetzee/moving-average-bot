import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { error as logError } from "@/lib/logger";

export async function GET() {
  try {
    let settings = await db.orm.public.GlobalSettings.first();
    if (!settings) {
      settings = await db.orm.public.GlobalSettings.create({});
    }
    return NextResponse.json(settings);
  } catch (error) {
    logError("Error fetching global settings", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to fetch settings" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const settings = await db.orm.public.GlobalSettings.first();
    if (!settings) {
      return NextResponse.json({ error: "Settings not found" }, { status: 404 });
    }

    const updated = await db.orm.public.GlobalSettings
      .where({ id: settings.id })
      .updateFirst({ updatedAt: new Date() });

    return NextResponse.json(updated);
  } catch (error) {
    logError("Error updating global settings", error instanceof Error ? error : undefined);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
