import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { NextRequest } from "next/server";
import { and, optionalFilters } from "@prisma/orm-postgres/orm-client";

vi.unmock("@/lib/db");

const HAS_DATABASE = Boolean(process.env.DATABASE_URL);

describe.skipIf(!HAS_DATABASE)("Prisma 8 PostgreSQL integration", () => {
  let db: typeof import("@/lib/db").db;
  let postCurrency: typeof import("@/app/api/bots/[botId]/currencies/route").POST;
  let getCurrencies: typeof import("@/app/api/bots/[botId]/currencies/route").GET;
  let getPositionSummary: typeof import("@/app/api/bots/[botId]/positions/summary/route").GET;
  let getTrades: typeof import("@/app/api/bots/[botId]/trades/route").GET;
  let getTradingStats: typeof import("@/lib/trading-stats").getTradingStats;
  let getAggregatedPnLForTrade: typeof import("@/lib/pnl-utils").getAggregatedPnLForTrade;

  const createdBotIds: string[] = [];

  beforeAll(async () => {
    const dbMod = await import("@/lib/db");
    db = dbMod.db;
    const currRoute = await import("@/app/api/bots/[botId]/currencies/route");
    postCurrency = currRoute.POST;
    getCurrencies = currRoute.GET;
    const summaryRoute = await import("@/app/api/bots/[botId]/positions/summary/route");
    getPositionSummary = summaryRoute.GET;
    const tradesRoute = await import("@/app/api/bots/[botId]/trades/route");
    getTrades = tradesRoute.GET;
    const statsMod = await import("@/lib/trading-stats");
    getTradingStats = statsMod.getTradingStats;
    const pnlMod = await import("@/lib/pnl-utils");
    getAggregatedPnLForTrade = pnlMod.getAggregatedPnLForTrade;
  });

  afterAll(async () => {
    for (const id of createdBotIds) {
      await db.orm.public.Bot.where({ id }).deleteFirst();
    }
    await db.close();
  });

  it("enforces unique (botId, symbol) constraint via SQLSTATE 23505 and returns HTTP 409", async () => {
    const botA = await db.orm.public.Bot.create({
      name: "Unique Test Bot A",
      encryptedKey: "test-encrypted-key-a",
    });
    const botB = await db.orm.public.Bot.create({
      name: "Unique Test Bot B",
      encryptedKey: "test-encrypted-key-b",
    });
    createdBotIds.push(botA.id, botB.id);

    const makeReq = (symbol: string) =>
      new NextRequest("http://localhost:3002/api/bots/test/currencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol,
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 200 },
          longLeverage: 2,
          shortLeverage: 2,
          marginAllocation: 50,
        }),
      });

    // First insert succeeds with 201
    const firstRes = await postCurrency(makeReq("btc"), {
      params: Promise.resolve({ botId: botA.id }),
    });
    expect(firstRes.status).toBe(201);
    const firstBody = await firstRes.json();
    expect(firstBody.symbol).toBe("BTC");
    expect(firstBody.strategyConfig).toEqual({ period: 200 });

    // Duplicate (botId, symbol) hits SQLSTATE 23505 -> 409
    const dupRes = await postCurrency(makeReq("BTC"), {
      params: Promise.resolve({ botId: botA.id }),
    });
    expect(dupRes.status).toBe(409);
    const dupBody = await dupRes.json();
    expect(dupBody.error).toBe("Currency with this symbol already exists for this bot");

    // Same symbol on a different bot succeeds with 201
    const otherBotRes = await postCurrency(makeReq("BTC"), {
      params: Promise.resolve({ botId: botB.id }),
    });
    expect(otherBotRes.status).toBe(201);
  });

  it("handles all 7 models, relation filters, aggregates, distinctOn, optionalFilters, and raw SQL queries", async () => {
    // 1. GlobalSettings defaults
    const gs = await db.orm.public.GlobalSettings.create({});
    expect(gs.id).toBeTruthy();
    expect(gs.createdAt).toBeInstanceOf(Date);
    expect(gs.updatedAt).toBeInstanceOf(Date);
    const gsUpdated = await db.orm.public.GlobalSettings.where({ id: gs.id }).updateFirst({
      updatedAt: new Date(gs.updatedAt.getTime() + 1000),
    });
    expect(gsUpdated?.updatedAt.getTime()).toBeGreaterThan(gs.updatedAt.getTime());
    await db.orm.public.GlobalSettings.where({ id: gs.id }).deleteFirst();

    // 2. Bot + defaults
    const bot = await db.orm.public.Bot.create({
      name: "Full Integration Bot",
      encryptedKey: "test-encrypted-key-full",
    });
    createdBotIds.push(bot.id);
    expect(bot.id).toBeTruthy();
    expect(bot.isEnabled).toBe(false);
    expect(bot.maxLeverage).toBe(5);
    expect(bot.discordNotifyOnRun).toBe(true);
    expect(bot.createdAt).toBeInstanceOf(Date);

    // 3. Currencies (both enum strategies + Jsonb)
    const btc = await db.orm.public.Currency.create({
      botId: bot.id,
      symbol: "BTC",
      name: "Bitcoin",
      strategy: "SINGLE_SMA",
      strategyConfig: { period: 200 },
      longLeverage: 3,
      shortLeverage: 2,
      marginAllocation: 60,
      atrTrailingEnabled: true,
      atrPeriod: 14,
      atrMultiplier: 2.5,
      atrClosePercent: 0.25,
    });
    const eth = await db.orm.public.Currency.create({
      botId: bot.id,
      symbol: "ETH",
      name: "Ethereum",
      strategy: "SMA_CROSSOVER",
      strategyConfig: { fastPeriod: 20, slowPeriod: 50 },
      longLeverage: 2,
      shortLeverage: 2,
      marginAllocation: 40,
    });

    // 4. Trades + PartialCloses
    const openTrade = await db.orm.public.Trade.create({
      currencyId: btc.id,
      type: "LONG",
      status: "OPEN",
      entryPrice: 50000.25,
      movingAverageData: { value: 49500.5 },
      leverage: 3,
      walletBalance: 10000,
      quantity: 0.5,
      remainingQuantity: 0.25,
    });
    const closedTrade = await db.orm.public.Trade.create({
      currencyId: eth.id,
      type: "SHORT",
      status: "CLOSED",
      entryPrice: 3000,
      exitPrice: 2700,
      movingAverageData: { fast: 2900, slow: 3100 },
      leverage: 2,
      profitPercent: 20,
      profitUsd: 600.5,
      walletBalance: 10000,
      closingBalance: 10600.5,
      quantity: 2,
      remainingQuantity: 0,
      closedAt: new Date(),
    });

    await db.orm.public.PartialClose.create({
      tradeId: openTrade.id,
      quantity: 0.25,
      exitPrice: 52000,
      profitPercent: 12,
      profitUsd: 500.25,
      isAtrStop: true,
    });

    // Verify GET currencies route (include filtered trades)
    const currRes = await getCurrencies(
      new NextRequest("http://localhost:3002/api/bots/test/currencies"),
      { params: Promise.resolve({ botId: bot.id }) }
    );
    expect(currRes.status).toBe(200);
    const currList = await currRes.json();
    expect(currList).toHaveLength(2);
    expect(currList[0].symbol).toBe("BTC");
    expect(currList[0].trades).toHaveLength(1);
    expect(currList[0].trades[0].id).toBe(openTrade.id);
    expect(currList[1].symbol).toBe("ETH");
    expect(currList[1].trades).toHaveLength(0);

    // Verify nested relation aggregate (pnl route logic)
    const [closedAgg, openPartialAgg] = await Promise.all([
      db.orm.public.Trade
        .where({ status: "CLOSED" })
        .where((t) => t.currency.some({ botId: bot.id }))
        .aggregate((agg) => ({ profitUsd: agg.sum("profitUsd") })),
      db.orm.public.PartialClose
        .where((pc) =>
          pc.trade.some((t) => and(t.status.eq("OPEN"), t.currency.some({ botId: bot.id })))
        )
        .aggregate((agg) => ({ profitUsd: agg.sum("profitUsd") })),
    ]);
    expect(closedAgg.profitUsd).toBeCloseTo(600.5, 5);
    expect(openPartialAgg.profitUsd).toBeCloseTo(500.25, 5);

    // Verify getTradingStats & getAggregatedPnLForTrade
    const stats = await getTradingStats(bot.id);
    expect(stats.totalTrades).toBe(1);
    expect(stats.winningTrades).toBe(1);
    expect(stats.totalProfitUsd).toBeCloseTo(600.5, 5);

    const aggPnl = await getAggregatedPnLForTrade(openTrade.id);
    expect(aggPnl.totalProfitUsd).toBeCloseTo(500.25, 5);
    expect(aggPnl.totalProfitPercent).toBeCloseTo(12, 5);

    // Verify GET trades route with optionalFilters (undefined filters must not error)
    const allTradesRes = await getTrades(
      new NextRequest("http://localhost:3002/api/bots/test/trades"),
      { params: Promise.resolve({ botId: bot.id }) }
    );
    expect(allTradesRes.status).toBe(200);
    expect(await allTradesRes.json()).toHaveLength(2);

    const filteredTrades = await db.orm.public.Trade
      .where((t) => t.currency.some({ botId: bot.id }))
      .with(optionalFilters({ status: "OPEN" as const, currencyId: undefined }))
      .all();
    expect(filteredTrades).toHaveLength(1);
    expect(filteredTrades[0].id).toBe(openTrade.id);

    // 5. WalletSnapshots + PositionSnapshots (createAndCount + distinctOn + raw SQL summary route)
    const t1 = new Date(Date.now() - 86_400_000);
    const t2 = new Date();
    await db.orm.public.WalletSnapshot.create({ botId: bot.id, balance: 10000, timestamp: t1 });
    await db.orm.public.WalletSnapshot.create({ botId: bot.id, balance: 11100.75, timestamp: t2 });

    const insertedCount = await db.orm.public.PositionSnapshot.createAndCount([
      {
        currencyId: btc.id,
        positionType: "LONG",
        currentPrice: 50000,
        entryPrice: 50000,
        movingAverageData: { value: 49500 },
        unrealizedPnlUsd: 0,
        unrealizedPnlPct: 0,
        cumulativePnlUsd: 0,
        cumulativePnlPct: 0,
        walletBalance: 10000,
        positionSize: 0.5,
        positionValue: 25000,
        timestamp: t1,
      },
      {
        currencyId: btc.id,
        positionType: "LONG",
        currentPrice: 53000,
        entryPrice: 50000,
        movingAverageData: { value: 50100 },
        unrealizedPnlUsd: 750,
        unrealizedPnlPct: 6,
        cumulativePnlUsd: 1250.25,
        cumulativePnlPct: 12.5,
        walletBalance: 11100.75,
        positionSize: 0.25,
        positionValue: 13250,
        timestamp: t2,
      },
    ]);
    expect(insertedCount).toBe(2);

    // distinctOn (discord.ts query)
    const latestPerCurrency = await db.orm.public.PositionSnapshot
      .where((ps) => ps.currency.some({ botId: bot.id }))
      .orderBy([(ps) => ps.currencyId.asc(), (ps) => ps.timestamp.desc()])
      .distinctOn("currencyId")
      .include("currency", (c) => c.select("symbol"))
      .all();
    expect(latestPerCurrency).toHaveLength(1);
    expect(latestPerCurrency[0].currentPrice).toBe(53000);
    expect(latestPerCurrency[0].currency?.symbol).toBe("BTC");

    // positions/summary raw SQL route (DISTINCT ON + UNION ALL)
    const summaryRes = await getPositionSummary(
      new NextRequest("http://localhost:3002/api/bots/test/positions/summary"),
      { params: Promise.resolve({ botId: bot.id }) }
    );
    expect(summaryRes.status).toBe(200);
    const summary = await summaryRes.json();
    expect(summary.overall.startingBalance).toBe(10000);
    expect(summary.overall.currentBalance).toBe(11100.75);
    const btcSummary = summary.currencies.find((c: { symbol: string }) => c.symbol === "BTC");
    expect(btcSummary.firstSnapshot.currentPrice).toBe(50000);
    expect(btcSummary.latestSnapshot.currentPrice).toBe(53000);
    expect(btcSummary.latestSnapshot.movingAverageData).toEqual({ value: 50100 });
    expect(closedTrade.id).toBeTruthy();
  });

  it("rolls back a transaction cleanly when an error is thrown", async () => {
    const botName = "Rollback Test Bot";
    await expect(
      db.transaction(async (tx) => {
        await tx.orm.public.Bot.create({
          name: botName,
          encryptedKey: "rollback-key",
        });
        throw new Error("Simulated failure");
      })
    ).rejects.toThrow("Simulated failure");

    const found = await db.orm.public.Bot.where({ name: botName }).first();
    expect(found).toBeNull();
  });
});
