import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const currencies = await prisma.currency.findMany();
  for (const currency of currencies) {
    await prisma.currency.update({
      where: { id: currency.id },
      data: {
        strategy: "SINGLE_SMA",
        strategyConfig: { period: currency.movingAverage },
      },
    });
  }
  console.log(`Migrated ${currencies.length} currencies`);

  const trades = await prisma.trade.findMany();
  for (const trade of trades) {
    await prisma.trade.update({
      where: { id: trade.id },
      data: {
        movingAverageData: { value: trade.movingAverage },
      },
    });
  }
  console.log(`Migrated ${trades.length} trades`);

  const snapshots = await prisma.positionSnapshot.findMany();
  for (const snapshot of snapshots) {
    await prisma.positionSnapshot.update({
      where: { id: snapshot.id },
      data: {
        movingAverageData: { value: snapshot.movingAverage },
      },
    });
  }
  console.log(`Migrated ${snapshots.length} position snapshots`);
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
