import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AppRoot() {
  const firstBot = await prisma.bot.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  if (firstBot) {
    redirect(`/bots/${firstBot.id}`);
  }

  redirect("/bots/new");
}
