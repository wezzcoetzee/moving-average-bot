import { describe, it, expect, vi, beforeEach } from "vitest";
import type { PriceDataMap } from "../trading-types";

const mockGetPosition = vi.fn();

vi.mock("../hyperliquid", () => ({
  getPosition: (...args: unknown[]) => mockGetPosition(...args),
  calculateSMA: (prices: number[]) => {
    if (prices.length === 0) return 0;
    const sum = prices.reduce((acc: number, price: number) => acc + price, 0);
    return sum / prices.length;
  },
}));

const mockPrisma = {
  trade: {
    findMany: vi.fn(),
  },
  positionSnapshot: {
    createMany: vi.fn(),
  },
};

vi.mock("@/lib/db", () => ({
  prisma: mockPrisma,
}));

describe("position-snapshots", () => {
  const testCredentials = {
    walletAddress: "0xtest",
    privateKey: "0xprivatekey",
  };

  const baseCurrency = {
    id: "currency-1",
    botId: "bot-1",
    symbol: "BTC",
    name: "Bitcoin",
    strategy: "SINGLE_SMA",
    strategyConfig: { period: 50 },
    longLeverage: 3,
    shortLeverage: 3,
    marginAllocation: 1000,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.trade.findMany.mockResolvedValue([]);
  });

  describe("recordPositionSnapshots", () => {
    it("should not create snapshots when no currencies provided", async () => {
      // #given
      const currencies: typeof baseCurrency[] = [];
      const priceData: PriceDataMap = new Map();

      // #when
      const { recordPositionSnapshots } = await import("../position-snapshots");
      await recordPositionSnapshots(currencies, 10000, testCredentials, priceData);

      // #then
      expect(mockPrisma.positionSnapshot.createMany).not.toHaveBeenCalled();
    });

    it("should skip currencies without price data", async () => {
      // #given
      const currencies = [baseCurrency];
      const priceData: PriceDataMap = new Map();
      mockGetPosition.mockResolvedValue(null);

      // #when
      const { recordPositionSnapshots } = await import("../position-snapshots");
      await recordPositionSnapshots(currencies, 10000, testCredentials, priceData);

      // #then
      expect(mockPrisma.positionSnapshot.createMany).not.toHaveBeenCalled();
    });

    it("should create snapshot with no position data", async () => {
      // #given
      const currencies = [baseCurrency];
      const priceData: PriceDataMap = new Map([
        ["BTC", { currentPrice: 50000, historicalPrices: [], previousDayClose: 48000 }],
      ]);
      mockGetPosition.mockResolvedValue(null);

      // #when
      const { recordPositionSnapshots } = await import("../position-snapshots");
      await recordPositionSnapshots(currencies, 10000, testCredentials, priceData);

      // #then
      expect(mockPrisma.positionSnapshot.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            currencyId: "currency-1",
            positionType: null,
            currentPrice: 50000,
            entryPrice: null,
            movingAverageData: {},
            unrealizedPnlUsd: 0,
            unrealizedPnlPct: 0,
            walletBalance: 10000,
            positionSize: 0,
            positionValue: 0,
          }),
        ],
      });
    });

    it("should calculate unrealized PnL for LONG position", async () => {
      // #given
      const currencies = [baseCurrency];
      const priceData: PriceDataMap = new Map([
        ["BTC", { currentPrice: 55000, historicalPrices: [], previousDayClose: 48000 }],
      ]);
      mockGetPosition.mockResolvedValue({
        szi: "0.5",
        entryPx: "50000",
        positionValue: "25000",
        unrealizedPnl: "2500",
      });

      // #when
      const { recordPositionSnapshots } = await import("../position-snapshots");
      await recordPositionSnapshots(currencies, 10000, testCredentials, priceData);

      // #then
      expect(mockPrisma.positionSnapshot.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            positionType: "LONG",
            entryPrice: 50000,
            unrealizedPnlUsd: 2500,
            unrealizedPnlPct: 10,
            positionSize: 0.5,
            positionValue: 25000,
          }),
        ],
      });
    });

    it("should calculate unrealized PnL for SHORT position", async () => {
      // #given
      const currencies = [baseCurrency];
      const priceData: PriceDataMap = new Map([
        ["BTC", { currentPrice: 45000, historicalPrices: [], previousDayClose: 48000 }],
      ]);
      mockGetPosition.mockResolvedValue({
        szi: "-0.5",
        entryPx: "50000",
        positionValue: "25000",
        unrealizedPnl: "2500",
      });

      // #when
      const { recordPositionSnapshots } = await import("../position-snapshots");
      await recordPositionSnapshots(currencies, 10000, testCredentials, priceData);

      // #then
      expect(mockPrisma.positionSnapshot.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            positionType: "SHORT",
            entryPrice: 50000,
            unrealizedPnlUsd: 2500,
            unrealizedPnlPct: 10,
            positionSize: 0.5,
          }),
        ],
      });
    });

    it("should treat zero szi as no position", async () => {
      // #given
      const currencies = [baseCurrency];
      const priceData: PriceDataMap = new Map([
        ["BTC", { currentPrice: 50000, historicalPrices: [], previousDayClose: 48000 }],
      ]);
      mockGetPosition.mockResolvedValue({
        szi: "0",
        entryPx: "50000",
        positionValue: "0",
        unrealizedPnl: "0",
      });

      // #when
      const { recordPositionSnapshots } = await import("../position-snapshots");
      await recordPositionSnapshots(currencies, 10000, testCredentials, priceData);

      // #then
      expect(mockPrisma.positionSnapshot.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            positionType: null,
            positionSize: 0,
          }),
        ],
      });
    });

    it("should include realized PnL from closed trades", async () => {
      // #given
      const currencies = [baseCurrency];
      const priceData: PriceDataMap = new Map([
        ["BTC", { currentPrice: 50000, historicalPrices: [], previousDayClose: 48000 }],
      ]);
      mockGetPosition.mockResolvedValue(null);
      mockPrisma.trade.findMany.mockResolvedValue([
        { currencyId: "currency-1", profitUsd: 500, profitPercent: 5 },
        { currencyId: "currency-1", profitUsd: 300, profitPercent: 3 },
      ]);

      // #when
      const { recordPositionSnapshots } = await import("../position-snapshots");
      await recordPositionSnapshots(currencies, 10000, testCredentials, priceData);

      // #then
      expect(mockPrisma.positionSnapshot.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            cumulativePnlUsd: 800,
            cumulativePnlPct: 8,
          }),
        ],
      });
    });

    it("should combine realized and unrealized PnL for cumulative", async () => {
      // #given
      const currencies = [baseCurrency];
      const priceData: PriceDataMap = new Map([
        ["BTC", { currentPrice: 55000, historicalPrices: [], previousDayClose: 48000 }],
      ]);
      mockGetPosition.mockResolvedValue({
        szi: "0.5",
        entryPx: "50000",
        positionValue: "25000",
        unrealizedPnl: "2500",
      });
      mockPrisma.trade.findMany.mockResolvedValue([
        { currencyId: "currency-1", profitUsd: 1000, profitPercent: 10 },
      ]);

      // #when
      const { recordPositionSnapshots } = await import("../position-snapshots");
      await recordPositionSnapshots(currencies, 10000, testCredentials, priceData);

      // #then
      expect(mockPrisma.positionSnapshot.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            unrealizedPnlUsd: 2500,
            cumulativePnlUsd: 3500,
            cumulativePnlPct: 20,
          }),
        ],
      });
    });

    it("should handle multiple currencies", async () => {
      // #given
      const currencies = [
        baseCurrency,
        { ...baseCurrency, id: "currency-2", symbol: "ETH", name: "Ethereum" },
      ];
      const priceData: PriceDataMap = new Map([
        ["BTC", { currentPrice: 50000, historicalPrices: [], previousDayClose: 48000 }],
        ["ETH", { currentPrice: 3000, historicalPrices: [], previousDayClose: 2800 }],
      ]);
      mockGetPosition.mockResolvedValue(null);

      // #when
      const { recordPositionSnapshots } = await import("../position-snapshots");
      await recordPositionSnapshots(currencies, 10000, testCredentials, priceData);

      // #then
      expect(mockPrisma.positionSnapshot.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({ currencyId: "currency-1", currentPrice: 50000 }),
          expect.objectContaining({ currencyId: "currency-2", currentPrice: 3000 }),
        ]),
      });
    });

    it("should handle getPosition errors gracefully", async () => {
      // #given
      const currencies = [baseCurrency];
      const priceData: PriceDataMap = new Map([
        ["BTC", { currentPrice: 50000, historicalPrices: [], previousDayClose: 48000 }],
      ]);
      mockGetPosition.mockRejectedValue(new Error("API error"));

      // #when
      const { recordPositionSnapshots } = await import("../position-snapshots");
      await recordPositionSnapshots(currencies, 10000, testCredentials, priceData);

      // #then
      expect(mockPrisma.positionSnapshot.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            positionType: null,
            positionSize: 0,
          }),
        ],
      });
    });

    it("should handle null profit values in closed trades", async () => {
      // #given
      const currencies = [baseCurrency];
      const priceData: PriceDataMap = new Map([
        ["BTC", { currentPrice: 50000, historicalPrices: [], previousDayClose: 48000 }],
      ]);
      mockGetPosition.mockResolvedValue(null);
      mockPrisma.trade.findMany.mockResolvedValue([
        { currencyId: "currency-1", profitUsd: null, profitPercent: null },
        { currencyId: "currency-1", profitUsd: 500, profitPercent: 5 },
      ]);

      // #when
      const { recordPositionSnapshots } = await import("../position-snapshots");
      await recordPositionSnapshots(currencies, 10000, testCredentials, priceData);

      // #then
      expect(mockPrisma.positionSnapshot.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            cumulativePnlUsd: 500,
            cumulativePnlPct: 5,
          }),
        ],
      });
    });
  });
});
