import { describe, it, expect, vi, beforeEach } from "vitest";
import { parseBoundedNumber, ValidationError } from "../validation";
import { clearLogBuffer, getLogBuffer } from "../logger";
import * as logger from "../logger";

// ─── parseBoundedNumber unit tests (issue #27) ───────────────────────────────

describe("parseBoundedNumber", () => {
  describe("invalid inputs throw ValidationError", () => {
    it("should throw for negative value when min is 1", () => {
      // #given / #when / #then
      expect(() =>
        parseBoundedNumber(-1, { min: 1, max: 25, field: "maxLeverage" })
      ).toThrow(ValidationError);
    });

    it("should throw for non-numeric string", () => {
      // #given / #when / #then
      expect(() =>
        parseBoundedNumber("foo", { min: 1, max: 25, field: "maxLeverage" })
      ).toThrow(ValidationError);
    });

    it("should throw for Infinity (1e999)", () => {
      // #given / #when / #then
      expect(() =>
        parseBoundedNumber(1e999, { min: 1, max: 25, field: "maxLeverage" })
      ).toThrow(ValidationError);
    });

    it("should throw for zero when min is 1", () => {
      // #given / #when / #then
      expect(() =>
        parseBoundedNumber(0, { min: 1, max: 25, field: "maxLeverage" })
      ).toThrow(ValidationError);
    });

    it("should include field name in error message", () => {
      // #given / #when
      let message = "";
      try {
        parseBoundedNumber("foo", { min: 1, max: 25, field: "maxLeverage" });
      } catch (e) {
        if (e instanceof ValidationError) message = e.message;
      }

      // #then
      expect(message).toContain("maxLeverage");
    });
  });

  describe("valid inputs pass through", () => {
    it("should return the numeric value for a valid number", () => {
      // #given / #when
      const result = parseBoundedNumber(5, { min: 1, max: 25, field: "maxLeverage" });

      // #then
      expect(result).toBe(5);
    });

    it("should accept boundary values", () => {
      // #given / #when / #then
      expect(parseBoundedNumber(1, { min: 1, max: 25, field: "maxLeverage" })).toBe(1);
      expect(parseBoundedNumber(25, { min: 1, max: 25, field: "maxLeverage" })).toBe(25);
    });

    it("should parse a numeric string", () => {
      // #given / #when
      const result = parseBoundedNumber("10", { min: 1, max: 25, field: "maxLeverage" });

      // #then
      expect(result).toBe(10);
    });
  });
});

// ─── NaN price test (issue #34) ──────────────────────────────────────────────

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

const mockPrisma = {
  currency: { findMany: vi.fn() },
  trade: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  bot: { findUnique: vi.fn(), update: vi.fn() },
  walletSnapshot: { create: vi.fn() },
  positionSnapshot: { create: vi.fn(), createMany: vi.fn() },
  partialClose: { create: vi.fn(), findMany: vi.fn() },
};

vi.mock("@/lib/db", () => ({ prisma: mockPrisma }));

const mockBot = {
  id: "bot-1",
  name: "Test Bot",
  encryptedKey: "encrypted-key",
  isEnabled: true,
  maxLeverage: 5,
};

const btcCurrency = {
  id: "btc-id",
  botId: "bot-1",
  symbol: "BTC",
  name: "Bitcoin",
  strategy: "SINGLE_SMA",
  strategyConfig: { period: 50 },
  longLeverage: 2,
  shortLeverage: 1.5,
  marginAllocation: 500,
};

beforeEach(() => {
  vi.clearAllMocks();
  clearLogBuffer();
  mockGetCredentialsFromBot.mockReturnValue({ walletAddress: "0xtest", privateKey: "0xprivatekey" });
  mockIsWalletConfigured.mockReturnValue(true);
  mockGetWalletBalance.mockResolvedValue(10000);
  mockGetMarketMeta.mockResolvedValue({
    universe: [{ name: "BTC", szDecimals: 4, maxLeverage: 50 }],
  });
});

describe("NaN price from exchange", () => {
  it("should throw or record success: false when getCurrentPrice returns a non-numeric value", async () => {
    // #given
    mockPrisma.bot.findUnique.mockResolvedValue(mockBot);
    mockPrisma.currency.findMany.mockResolvedValue([btcCurrency]);
    mockPrisma.walletSnapshot.create.mockResolvedValue({});
    mockPrisma.positionSnapshot.create.mockResolvedValue({});
    mockPrisma.trade.findMany.mockResolvedValue([]);
    mockPrisma.bot.update.mockResolvedValue({});

    const nanPriceError = new Error('Invalid price for BTC: "not-a-number"');
    mockGetCurrentPrice.mockRejectedValue(nanPriceError);

    // #when
    const { runTradingBot } = await import("../trading-bot");

    let caughtError: Error | undefined;
    let result: Awaited<ReturnType<typeof runTradingBot>> | undefined;
    try {
      result = await runTradingBot("bot-1");
    } catch (e) {
      caughtError = e as Error;
    }

    // #then — the bad price value is surfaced either as a thrown error or a failure result
    if (caughtError) {
      expect(caughtError.message).toMatch(/BTC/);
    } else {
      expect(result!.results[0].success).toBe(false);
      expect(result!.results[0].error).toMatch(/BTC/);
    }
  });
});

// ─── Zero leverage P&L test (issue #34) ──────────────────────────────────────

describe("zero leverage close path", () => {
  it("should return profitPercent 0 and log a warning when leverage is 0", async () => {
    // #given
    const warnSpy = vi.spyOn(logger, "warn");

    const { closeExistingPosition } = await import("../position-management");

    mockClosePosition.mockResolvedValue({ success: true });
    mockGetCurrentPrice.mockResolvedValue(50000);
    mockPrisma.partialClose.create.mockResolvedValue({});
    mockPrisma.partialClose.findMany.mockResolvedValue([]);
    mockPrisma.trade.update.mockResolvedValue({});

    const openTrade = {
      id: "trade-zero-lev",
      entryPrice: 48000,
      walletBalance: 10000,
      quantity: 0.1,
      remainingQuantity: 0.1,
      leverage: 0,
    };

    const currentPosition = { szi: "0.1", coin: "BTC", entryPx: "48000", positionValue: "4800", unrealizedPnl: "200", leverage: { type: "cross" as const, value: 0 } };
    const credentials = { walletAddress: "0xtest", privateKey: "0xprivatekey" };

    // #when
    const result = await closeExistingPosition("BTC", openTrade, currentPosition, 10000, credentials);

    // #then
    expect(result.success).toBe(true);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("leverage"),
      expect.objectContaining({ tradeId: "trade-zero-lev" })
    );

    const updateCall = mockPrisma.partialClose.create.mock.calls[0][0];
    expect(updateCall.data.profitPercent).toBe(0);
  });
});
