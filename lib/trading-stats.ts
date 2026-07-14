import { prisma } from "./db";

export async function getTradingStats(botId: string) {
  const trades = await prisma.trade.findMany({
    where: { status: "CLOSED", currency: { botId } },
    orderBy: { closedAt: "desc" },
  });

  const totalTrades = trades.length;
  const winningTrades = trades.filter(
    (t) => (t.profitPercent ?? 0) > 0
  ).length;
  const losingTrades = trades.filter((t) => (t.profitPercent ?? 0) < 0).length;

  const totalProfitPercent = trades.reduce(
    (sum, t) => sum + (t.profitPercent ?? 0),
    0
  );
  const totalProfitUsd = trades.reduce(
    (sum, t) => sum + (t.profitUsd ?? 0),
    0
  );

  const averageProfitPercent =
    totalTrades > 0 ? totalProfitPercent / totalTrades : 0;
  const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;

  return {
    totalTrades,
    winningTrades,
    losingTrades,
    winRate,
    totalProfitPercent,
    totalProfitUsd,
    averageProfitPercent,
  };
}
