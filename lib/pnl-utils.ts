import { prisma } from "./db";

interface PartialCloseData {
  quantity: number;
  profitPercent: number | null;
  profitUsd: number | null;
}

export interface AggregatedPnL {
  totalProfitUsd: number;
  totalProfitPercent: number;
}

export function aggregatePnL(partialCloses: PartialCloseData[]): AggregatedPnL {
  const totalProfitUsd = partialCloses.reduce(
    (sum, pc) => sum + (pc.profitUsd ?? 0),
    0
  );

  let totalWeightedProfit = 0;
  let totalQuantity = 0;
  for (const pc of partialCloses) {
    if (pc.profitPercent !== null) {
      totalWeightedProfit += pc.profitPercent * pc.quantity;
      totalQuantity += pc.quantity;
    }
  }
  const totalProfitPercent = totalQuantity > 0 ? totalWeightedProfit / totalQuantity : 0;

  return { totalProfitUsd, totalProfitPercent };
}

export async function getAggregatedPnLForTrade(tradeId: string): Promise<AggregatedPnL> {
  const partialCloses = await prisma.partialClose.findMany({
    where: { tradeId },
    select: { quantity: true, profitPercent: true, profitUsd: true },
  });

  return aggregatePnL(partialCloses);
}
