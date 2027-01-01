import "temporal-polyfill/full/global";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "./prisma/contract";
import contractJson from "./prisma/contract.json";

export const contract = contractFromJson<Contract>(contractJson);

const createClient = () =>
  postgres({
    contract,
    ...(process.env.DATABASE_URL ? { url: process.env.DATABASE_URL } : {}),
  });

type DbClient = ReturnType<typeof createClient>;

const globalForDb = globalThis as unknown as {
  db: DbClient | undefined;
};

export const db = globalForDb.db ?? createClient();

if (process.env.TEST_MODE !== "true") {
  globalForDb.db = db;
}

export default db;
