import { describe, it, expect, vi, beforeEach } from "vitest";
import { clearLogBuffer } from "../logger";
import { createMockDb, resetMockDb } from "./mock-db";

const mockGetCurrentPrice = vi.fn();
const mockGetHistoricalPrices = vi.fn();
const mockCalculateSMA = vi.fn();
const mockGetPosition = vi.fn();
const mockGetWalletBalance = vi.fn();
const mockOpenPosition = vi.fn();
const mockClosePosition = vi.fn();
const mockIsWalletConfigured = vi.fn();
const mockGetCredentialsFromBot = vi.fn();
const mockGetMarketMeta = vi.fn();

vi.mock("../hyperliquid", () => ({
  getCurrentPrice: (...args: unknown[]) => mockGetCurrentPrice(...args),
  getHistoricalPrices: (...args: unknown[]) => mockGetHistoricalPrices(...args),
  calculateSMA: (...args: unknown[]) => mockCalculateSMA(...args),
  getPosition: (...args: unknown[]) => mockGetPosition(...args),
  getWalletBalance: (...args: unknown[]) => mockGetWalletBalance(...args),
  openPosition: (...args: unknown[]) => mockOpenPosition(...args),
  closePosition: (...args: unknown[]) => mockClosePosition(...args),
  isWalletConfigured: (...args: unknown[]) => mockIsWalletConfigured(...args),
  getCredentialsFromBot: (...args: unknown[]) => mockGetCredentialsFromBot(...args),
  getMarketMeta: (...args: unknown[]) => mockGetMarketMeta(...args),
  getDailyCandles: vi.fn(),
  calculateATR: vi.fn(),
  calculateATRStopPrice: vi.fn(),
  placeStopOrder: vi.fn(),
  cancelOrder: vi.fn(),
  checkStopOrderFilled: vi.fn(),
}));


const mockDb = createMockDb();

vi.mock("@/lib/db", () => ({
  db: mockDb,
}));

describe("trading-bot", () => {
  const testCredentials = {
    walletAddress: "0xtest",
    privateKey: "0xprivatekey",
  };

  const mockBot = {
    id: "bot-1",
    name: "Test Bot",
    encryptedKey: "encrypted-key",
    isEnabled: true,
    maxLeverage: 5,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    resetMockDb(mockDb);
    clearLogBuffer();

    mockGetCredentialsFromBot.mockReturnValue(testCredentials);
    mockIsWalletConfigured.mockReturnValue(true);
    mockGetWalletBalance.mockResolvedValue(10000);
    mockGetMarketMeta.mockResolvedValue({
      universe: [
        { name: "BTC", szDecimals: 4, maxLeverage: 50 },
        { name: "ETH", szDecimals: 3, maxLeverage: 50 },
      ],
    });
  });

  describe("runTradingBot", () => {
    it("should return error when bot is not found", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(null);

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(false);
      expect(result.results[0].error).toContain("No bot with id bot-1");
    });

    it("should return error when wallet is not configured", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockIsWalletConfigured.mockReturnValue(false);

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(false);
      expect(result.results[0].error).toContain("Failed to derive wallet");
    });

    it("should return error when bot is disabled", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue({
        ...mockBot,
        isEnabled: false,
      });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(false);
      expect(result.results[0].error).toContain("Enable the bot");
    });

    it("should return success when no active currencies", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([]);

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(true);
      expect(result.results[0].message).toContain("No active currencies");
    });

    it("should process currencies and open long position when price > MA", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 50 },
          longLeverage: 2,
          shortLeverage: 1.5,
          marginAllocation: 500,
        },
      ]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.first.mockResolvedValue(null);
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Trade.create.mockResolvedValue({
        id: "trade-123",
        type: "LONG",
        entryPrice: 52000,
        leverage: 2,
      });
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});

      const historicalPrices = Array(48).fill(50000);
      historicalPrices.push(52000);
      historicalPrices.push(51000);
      mockGetCurrentPrice.mockResolvedValue(52000);
      mockGetHistoricalPrices.mockResolvedValue(historicalPrices);
      mockCalculateSMA.mockReturnValue(50000);
      mockGetPosition.mockResolvedValue(null);
      mockOpenPosition.mockResolvedValue({ success: true, txId: "tx123" });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(true);
      expect(mockOpenPosition).toHaveBeenCalledWith(
        expect.objectContaining({
          symbol: "BTC",
          isLong: true,
          leverage: 2,
          sizeUsd: 500,
        })
      );
    });

    it("should process currencies and open short position when price < MA", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 50 },
          longLeverage: 2,
          shortLeverage: 1.5,
          marginAllocation: 500,
        },
      ]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.first.mockResolvedValue(null);
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Trade.create.mockResolvedValue({
        id: "trade-123",
        type: "SHORT",
        entryPrice: 48000,
        leverage: 1.5,
      });
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});

      const historicalPrices = Array(48).fill(50000);
      historicalPrices.push(48000);
      historicalPrices.push(49000);
      mockGetCurrentPrice.mockResolvedValue(48000);
      mockGetHistoricalPrices.mockResolvedValue(historicalPrices);
      mockCalculateSMA.mockReturnValue(50000);
      mockGetPosition.mockResolvedValue(null);
      mockOpenPosition.mockResolvedValue({ success: true, txId: "tx456" });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(true);
      expect(mockOpenPosition).toHaveBeenCalledWith(
        expect.objectContaining({
          symbol: "BTC",
          isLong: false,
          leverage: 1.5,
        })
      );
    });

    it("should skip initial entry when price is more than 5% from moving average", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 50 },
          longLeverage: 2,
          shortLeverage: 1.5,
          marginAllocation: 500,
        },
      ]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.first.mockResolvedValue(null);
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});

      // Price is 10% above MA — should be rejected
      const historicalPrices = Array(48).fill(50000);
      historicalPrices.push(55000);
      historicalPrices.push(54000);
      mockGetCurrentPrice.mockResolvedValue(55000);
      mockGetHistoricalPrices.mockResolvedValue(historicalPrices);
      mockCalculateSMA.mockReturnValue(50000);
      mockGetPosition.mockResolvedValue(null); // no existing position

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(true);
      expect(result.results[0].message).toContain("from MA");
      expect(result.results[0].message).toContain("skipping initial entry");
      expect(mockOpenPosition).not.toHaveBeenCalled();
    });

    it("should allow initial entry when price is within 5% of moving average", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 50 },
          longLeverage: 2,
          shortLeverage: 1.5,
          marginAllocation: 500,
        },
      ]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.first.mockResolvedValue(null);
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Trade.create.mockResolvedValue({
        id: "trade-123",
        type: "LONG",
        entryPrice: 51000,
        leverage: 2,
      });
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});

      // Price is 2% above MA — should be allowed
      const historicalPrices = Array(48).fill(50000);
      historicalPrices.push(51000);
      historicalPrices.push(50500);
      mockGetCurrentPrice.mockResolvedValue(51000);
      mockGetHistoricalPrices.mockResolvedValue(historicalPrices);
      mockCalculateSMA.mockReturnValue(50000);
      mockGetPosition.mockResolvedValue(null); // no existing position
      mockOpenPosition.mockResolvedValue({ success: true, txId: "tx789" });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(true);
      expect(mockOpenPosition).toHaveBeenCalled();
    });

    it("should skip when already in correct position", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 50 },
          longLeverage: 2,
          shortLeverage: 1.5,
          marginAllocation: 500,
        },
      ]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.first.mockResolvedValue(null);
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});

      const historicalPrices = Array(48).fill(50000);
      historicalPrices.push(52000);
      historicalPrices.push(51000);
      mockGetCurrentPrice.mockResolvedValue(52000);
      mockGetHistoricalPrices.mockResolvedValue(historicalPrices);
      mockCalculateSMA.mockReturnValue(50000);
      mockGetPosition.mockResolvedValue({
        coin: "BTC",
        szi: "0.1",
        entryPx: "51000",
        positionValue: "5100",
        unrealizedPnl: "100",
        leverage: { type: "cross", value: 2 },
      });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(true);
      expect(result.results[0].message).toContain("Already in LONG");
      expect(mockOpenPosition).not.toHaveBeenCalled();
      expect(mockClosePosition).not.toHaveBeenCalled();
    });

    it("should close and reverse position when signal changes", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 50 },
          longLeverage: 2,
          shortLeverage: 1.5,
          marginAllocation: 500,
        },
      ]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.first
        .mockResolvedValueOnce({
          id: "old-trade",
          entryPrice: 51000,
          walletBalance: 9500,
          quantity: 0.1,
          remainingQuantity: 0.1,
          leverage: 2,
        })
        .mockResolvedValueOnce({
          id: "old-trade",
          atrStopOrderId: null,
        });
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Trade.updateFirst.mockResolvedValue({});
      mockDb.orm.public.Trade.create.mockResolvedValue({
        id: "new-trade",
        type: "SHORT",
        entryPrice: 48000,
        leverage: 1.5,
      });
      mockDb.orm.public.PartialClose.create.mockResolvedValue({});
      mockDb.orm.public.PartialClose.all.mockResolvedValue([]);
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});

      mockGetCurrentPrice.mockResolvedValue(48000);
      mockGetHistoricalPrices.mockResolvedValue(Array(50).fill(50000));
      mockCalculateSMA.mockReturnValue(50000);
      mockGetPosition.mockResolvedValue({
        coin: "BTC",
        szi: "0.1",
        entryPx: "51000",
        positionValue: "5100",
        unrealizedPnl: "-300",
        leverage: { type: "cross", value: 2 },
      });
      mockClosePosition.mockResolvedValue({ success: true, txId: "close-tx" });
      mockOpenPosition.mockResolvedValue({ success: true, txId: "open-tx" });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(true);
      expect(mockClosePosition).toHaveBeenCalledWith("BTC", testCredentials);
      expect(mockOpenPosition).toHaveBeenCalledWith(
        expect.objectContaining({
          symbol: "BTC",
          isLong: false,
        })
      );
    });

    it("should handle insufficient historical data", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 50 },
          longLeverage: 2,
          shortLeverage: 1.5,
          marginAllocation: 500,
        },
      ]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});

      mockGetCurrentPrice.mockResolvedValue(50000);
      mockGetHistoricalPrices.mockResolvedValue(Array(30).fill(50000));

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(true);
      expect(result.results[0].success).toBe(false);
      expect(result.results[0].error).toContain("Need 50 days");
    });

    it("should handle zero margin allocation", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 50 },
          longLeverage: 2,
          shortLeverage: 1.5,
          marginAllocation: 0,
        },
      ]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.first.mockResolvedValue(null);
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});

      mockGetCurrentPrice.mockResolvedValue(52000);
      mockGetHistoricalPrices.mockResolvedValue(Array(50).fill(50000));
      mockCalculateSMA.mockReturnValue(50000);
      mockGetPosition.mockResolvedValue(null);

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(true);
      expect(result.results[0].success).toBe(false);
      expect(result.results[0].error).toContain("margin allocation");
    });

    it("should cap position size at wallet balance", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 50 },
          longLeverage: 2,
          shortLeverage: 1.5,
          marginAllocation: 50000,
        },
      ]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.first.mockResolvedValue(null);
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Trade.create.mockResolvedValue({ id: "trade-123" });
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});

      mockGetWalletBalance.mockResolvedValue(10000);
      mockGetCurrentPrice.mockResolvedValue(52000);
      mockGetHistoricalPrices.mockResolvedValue(Array(50).fill(50000));
      mockCalculateSMA.mockReturnValue(50000);
      mockGetPosition.mockResolvedValue(null);
      mockOpenPosition.mockResolvedValue({ success: true, txId: "tx123" });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      await runTradingBot("bot-1");

      // #then
      expect(mockOpenPosition).toHaveBeenCalledWith(
        expect.objectContaining({
          sizeUsd: 10000,
        })
      );
    });

    it("should handle open position failure", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 50 },
          longLeverage: 2,
          shortLeverage: 1.5,
          marginAllocation: 500,
        },
      ]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.first.mockResolvedValue(null);
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});

      mockGetCurrentPrice.mockResolvedValue(52000);
      mockGetHistoricalPrices.mockResolvedValue(Array(50).fill(50000));
      mockCalculateSMA.mockReturnValue(50000);
      mockGetPosition.mockResolvedValue(null);
      mockOpenPosition.mockResolvedValue({
        success: false,
        error: "Insufficient margin",
      });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(true);
      expect(result.results[0].success).toBe(false);
      expect(result.results[0].error).toBe("Insufficient margin");
    });
  });

  describe("getTradingStats", () => {
    it("should calculate correct stats with no trades", async () => {
      // #given
      mockDb.orm.public.Trade.all.mockResolvedValue([]);

      // #when
      const { getTradingStats } = await import("../trading-bot");
      const stats = await getTradingStats("bot-1");

      // #then
      expect(stats.totalTrades).toBe(0);
      expect(stats.winningTrades).toBe(0);
      expect(stats.losingTrades).toBe(0);
      expect(stats.winRate).toBe(0);
      expect(stats.totalProfitPercent).toBe(0);
      expect(stats.totalProfitUsd).toBe(0);
    });

    it("should calculate correct stats with mixed trades", async () => {
      // #given
      mockDb.orm.public.Trade.all.mockResolvedValue([
        { profitPercent: 5, profitUsd: 500 },
        { profitPercent: -3, profitUsd: -300 },
        { profitPercent: 10, profitUsd: 1000 },
        { profitPercent: -2, profitUsd: -200 },
        { profitPercent: 8, profitUsd: 800 },
      ]);

      // #when
      const { getTradingStats } = await import("../trading-bot");
      const stats = await getTradingStats("bot-1");

      // #then
      expect(stats.totalTrades).toBe(5);
      expect(stats.winningTrades).toBe(3);
      expect(stats.losingTrades).toBe(2);
      expect(stats.winRate).toBe(60);
      expect(stats.totalProfitPercent).toBe(18);
      expect(stats.totalProfitUsd).toBe(1800);
      expect(stats.averageProfitPercent).toBeCloseTo(3.6, 10);
    });

    it("should handle null profit values", async () => {
      // #given
      mockDb.orm.public.Trade.all.mockResolvedValue([
        { profitPercent: 5, profitUsd: 500 },
        { profitPercent: null, profitUsd: null },
        { profitPercent: -3, profitUsd: -300 },
      ]);

      // #when
      const { getTradingStats } = await import("../trading-bot");
      const stats = await getTradingStats("bot-1");

      // #then
      expect(stats.totalTrades).toBe(3);
      expect(stats.winningTrades).toBe(1);
      expect(stats.losingTrades).toBe(1);
      expect(stats.totalProfitPercent).toBe(2);
      expect(stats.totalProfitUsd).toBe(200);
    });

    it("should calculate 100% win rate when all trades profitable", async () => {
      // #given
      mockDb.orm.public.Trade.all.mockResolvedValue([
        { profitPercent: 5, profitUsd: 500 },
        { profitPercent: 3, profitUsd: 300 },
        { profitPercent: 8, profitUsd: 800 },
      ]);

      // #when
      const { getTradingStats } = await import("../trading-bot");
      const stats = await getTradingStats("bot-1");

      // #then
      expect(stats.winRate).toBe(100);
    });

    it("should calculate 0% win rate when all trades unprofitable", async () => {
      // #given
      mockDb.orm.public.Trade.all.mockResolvedValue([
        { profitPercent: -5, profitUsd: -500 },
        { profitPercent: -3, profitUsd: -300 },
        { profitPercent: -8, profitUsd: -800 },
      ]);

      // #when
      const { getTradingStats } = await import("../trading-bot");
      const stats = await getTradingStats("bot-1");

      // #then
      expect(stats.winRate).toBe(0);
    });
  });

  describe("position direction detection", () => {
    it("should correctly identify LONG position from positive szi", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 50 },
          longLeverage: 2,
          shortLeverage: 1.5,
          marginAllocation: 500,
        },
      ]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.first.mockResolvedValue(null);
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});

      mockGetCurrentPrice.mockResolvedValue(48000);
      mockGetHistoricalPrices.mockResolvedValue(Array(50).fill(50000));
      mockCalculateSMA.mockReturnValue(50000);
      mockGetPosition.mockResolvedValue({
        coin: "BTC",
        szi: "0.1",
        entryPx: "51000",
      });
      mockClosePosition.mockResolvedValue({ success: true });
      mockOpenPosition.mockResolvedValue({ success: true });
      mockDb.orm.public.Trade.create.mockResolvedValue({ id: "trade-123" });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      await runTradingBot("bot-1");

      // #then
      expect(mockClosePosition).toHaveBeenCalled();
      expect(mockOpenPosition).toHaveBeenCalledWith(
        expect.objectContaining({
          isLong: false,
        })
      );
    });

    it("should correctly identify SHORT position from negative szi", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 50 },
          longLeverage: 2,
          shortLeverage: 1.5,
          marginAllocation: 500,
        },
      ]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.first.mockResolvedValue(null);
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});

      const historicalPrices = Array(48).fill(50000);
      historicalPrices.push(52000);
      historicalPrices.push(51000);
      mockGetCurrentPrice.mockResolvedValue(52000);
      mockGetHistoricalPrices.mockResolvedValue(historicalPrices);
      mockCalculateSMA.mockReturnValue(50000);
      mockGetPosition.mockResolvedValue({
        coin: "BTC",
        szi: "-0.1",
        entryPx: "49000",
      });
      mockClosePosition.mockResolvedValue({ success: true });
      mockOpenPosition.mockResolvedValue({ success: true });
      mockDb.orm.public.Trade.create.mockResolvedValue({ id: "trade-123" });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      await runTradingBot("bot-1");

      // #then
      expect(mockClosePosition).toHaveBeenCalled();
      expect(mockOpenPosition).toHaveBeenCalledWith(
        expect.objectContaining({
          isLong: true,
        })
      );
    });

    it("should treat zero szi as no position", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 50 },
          longLeverage: 2,
          shortLeverage: 1.5,
          marginAllocation: 500,
        },
      ]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.first.mockResolvedValue(null);
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Trade.create.mockResolvedValue({ id: "trade-123" });
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});

      mockGetCurrentPrice.mockResolvedValue(52000);
      mockGetHistoricalPrices.mockResolvedValue(Array(50).fill(50000));
      mockCalculateSMA.mockReturnValue(50000);
      mockGetPosition.mockResolvedValue({
        coin: "BTC",
        szi: "0",
        entryPx: "0",
      });
      mockOpenPosition.mockResolvedValue({ success: true });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      await runTradingBot("bot-1");

      // #then
      expect(mockClosePosition).not.toHaveBeenCalled();
      expect(mockOpenPosition).toHaveBeenCalled();
    });
  });

  describe("orphan position reconciliation", () => {
    it("should close on-exchange position when trade.create fails after openPosition succeeds", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 50 },
          longLeverage: 2,
          shortLeverage: 1.5,
          marginAllocation: 500,
        },
      ]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.first.mockResolvedValue(null);
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});

      mockGetCurrentPrice.mockResolvedValue(52000);
      mockGetHistoricalPrices.mockResolvedValue(Array(50).fill(50000));
      mockCalculateSMA.mockReturnValue(50000);
      mockGetPosition.mockResolvedValue(null);
      mockOpenPosition.mockResolvedValue({ success: true, txId: "tx-orphan" });
      mockDb.orm.public.Trade.create.mockRejectedValue(new Error("DB connection lost"));
      mockClosePosition.mockResolvedValue({ success: true });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(mockClosePosition).toHaveBeenCalledWith("BTC", testCredentials);
      expect(result.results[0].success).toBe(false);
      expect(result.results[0].message).toContain("CRITICAL");
    });
  });

  describe("close position failure handling", () => {
    it("should not open new position if close fails", async () => {
      // #given
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          name: "Bitcoin",
          strategy: "SINGLE_SMA",
          strategyConfig: { period: 50 },
          longLeverage: 2,
          shortLeverage: 1.5,
          marginAllocation: 500,
        },
      ]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.first.mockResolvedValue(null);
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});

      mockGetCurrentPrice.mockResolvedValue(48000);
      mockGetHistoricalPrices.mockResolvedValue(Array(50).fill(50000));
      mockCalculateSMA.mockReturnValue(50000);
      mockGetPosition.mockResolvedValue({
        coin: "BTC",
        szi: "0.1",
        entryPx: "51000",
      });
      mockClosePosition.mockResolvedValue({
        success: false,
        error: "Market closed",
      });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.results[0].success).toBe(false);
      expect(result.results[0].error).toBe("Market closed");
      expect(mockOpenPosition).not.toHaveBeenCalled();
    });
  });

  describe("SMA Crossover strategy", () => {
    const crossoverCurrency = {
      id: "btc-id",
      botId: "bot-1",
      symbol: "BTC",
      name: "Bitcoin",
      strategy: "SMA_CROSSOVER",
      strategyConfig: { fastPeriod: 10, slowPeriod: 50 },
      longLeverage: 2,
      shortLeverage: 1.5,
      marginAllocation: 500,
      atrTrailingEnabled: false,
      atrPeriod: null,
      atrMultiplier: null,
      atrClosePercent: null,
    };

    beforeEach(() => {
      mockDb.orm.public.Bot.first.mockResolvedValue(mockBot);
      mockDb.orm.public.Currency.all.mockResolvedValue([crossoverCurrency]);
      mockDb.orm.public.WalletSnapshot.create.mockResolvedValue({});
      mockDb.orm.public.PositionSnapshot.createAndCount.mockResolvedValue({});
      mockDb.orm.public.Trade.first.mockResolvedValue(null);
      mockDb.orm.public.Trade.all.mockResolvedValue([]);
      mockDb.orm.public.Bot.updateFirst.mockResolvedValue({});
      mockGetPosition.mockResolvedValue(null);
    });

    it("should open long when fast SMA > slow SMA", async () => {
      // #given — 40 prices at 50000, 10 fast-period prices at 52000 → 3.17% divergence (≤5%)
      const prices = [...Array(40).fill(50000), ...Array(10).fill(52000), 99999];
      mockGetCurrentPrice.mockResolvedValue(52000);
      mockGetHistoricalPrices.mockResolvedValue(prices);
      mockCalculateSMA.mockImplementation((p: number[]) => {
        const sum = p.reduce((a: number, b: number) => a + b, 0);
        return sum / p.length;
      });
      mockDb.orm.public.Trade.create.mockResolvedValue({ id: "trade-123", type: "LONG", entryPrice: 52000, leverage: 2 });
      mockOpenPosition.mockResolvedValue({ success: true, txId: "tx-long" });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(true);
      expect(mockOpenPosition).toHaveBeenCalledWith(
        expect.objectContaining({ symbol: "BTC", isLong: true })
      );
    });

    it("should open short when fast SMA < slow SMA", async () => {
      // #given — 40 prices at 50000, 10 fast-period prices at 48000 → 3.23% divergence (≤5%)
      const prices = [...Array(40).fill(50000), ...Array(10).fill(48000), 99999];
      mockGetCurrentPrice.mockResolvedValue(48000);
      mockGetHistoricalPrices.mockResolvedValue(prices);
      mockCalculateSMA.mockImplementation((p: number[]) => {
        const sum = p.reduce((a: number, b: number) => a + b, 0);
        return sum / p.length;
      });
      mockDb.orm.public.Trade.create.mockResolvedValue({ id: "trade-123", type: "SHORT", entryPrice: 48000, leverage: 1.5 });
      mockOpenPosition.mockResolvedValue({ success: true, txId: "tx-short" });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(true);
      expect(mockOpenPosition).toHaveBeenCalledWith(
        expect.objectContaining({ symbol: "BTC", isLong: false })
      );
    });

    it("should skip crossover entry when SMAs diverged more than 5%", async () => {
      // #given — 40 prices at 48000, 10 prices at 52800 → 7.84% divergence (>5%)
      const prices = [...Array(40).fill(48000), ...Array(10).fill(52800), 99999];
      mockGetCurrentPrice.mockResolvedValue(52800);
      mockGetHistoricalPrices.mockResolvedValue(prices);
      mockCalculateSMA.mockImplementation((p: number[]) => {
        const sum = p.reduce((a: number, b: number) => a + b, 0);
        return sum / p.length;
      });

      // #when
      const { runTradingBot } = await import("../trading-bot");
      const result = await runTradingBot("bot-1");

      // #then
      expect(result.success).toBe(true);
      expect(result.results[0].message).toContain("skipping initial entry");
      expect(mockOpenPosition).not.toHaveBeenCalled();
    });
  });
});
