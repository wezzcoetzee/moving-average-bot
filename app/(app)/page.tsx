import { redirect } from "next/navigation";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AppRoot() {
  const firstBot = await db.orm.public.Bot
    .orderBy((b) => b.createdAt.asc())
    .select("id")
    .first();

  if (firstBot) {
    redirect(`/bots/${firstBot.id}`);
  }

  redirect("/bots/new");
}
