import { describe, it, expect, vi, beforeEach } from "vitest";

const {
  mockGetDailyCandles,
  mockCalculateATR,
  mockCalculateATRStopPrice,
  mockPlaceStopOrder,
  mockCancelOrder,
  mockCheckStopOrderFilled,
  mockGetPosition,
  mockGetCurrentPrice,
  mockPrisma,
} = vi.hoisted(() => {
  const mockGetDailyCandles = vi.fn();
  const mockCalculateATR = vi.fn();
  const mockCalculateATRStopPrice = vi.fn();
  const mockPlaceStopOrder = vi.fn();
  const mockCancelOrder = vi.fn();
  const mockCheckStopOrderFilled = vi.fn();
  const mockGetPosition = vi.fn();
  const mockGetCurrentPrice = vi.fn();

  const mockPrisma = {
    currency: {
      findMany: vi.fn(),
    },
    trade: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    partialClose: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
  };

  return {
    mockGetDailyCandles,
    mockCalculateATR,
    mockCalculateATRStopPrice,
    mockPlaceStopOrder,
    mockCancelOrder,
    mockCheckStopOrderFilled,
    mockGetPosition,
    mockGetCurrentPrice,
    mockPrisma,
  };
});

vi.mock("../hyperliquid", () => ({
  getDailyCandles: (...args: unknown[]) => mockGetDailyCandles(...args),
  calculateATR: (...args: unknown[]) => mockCalculateATR(...args),
  calculateATRStopPrice: (...args: unknown[]) => mockCalculateATRStopPrice(...args),
  placeStopOrder: (...args: unknown[]) => mockPlaceStopOrder(...args),
  cancelOrder: (...args: unknown[]) => mockCancelOrder(...args),
  checkStopOrderFilled: (...args: unknown[]) => mockCheckStopOrderFilled(...args),
  getPosition: (...args: unknown[]) => mockGetPosition(...args),
  getCurrentPrice: (...args: unknown[]) => mockGetCurrentPrice(...args),
}));

vi.mock("@/lib/db", () => ({
  prisma: mockPrisma,
}));

import {
  processATRTrailingStops,
  placeInitialATRStop,
  cancelATRStopForTrade,
  clearExtremeForDirectionChange,
} from "../atr-trailing-stop";
import type { UserCredentials } from "../hyperliquid";

describe("atr-trailing-stop", () => {

  const testCredentials: UserCredentials = {
    walletAddress: "0xtest",
    privateKey: "0xprivatekey",
  };

  beforeEach(() => {
    vi.resetAllMocks();
    mockPrisma.trade.findMany.mockImplementation(async (args?: { where?: { currencyId?: { in?: string[] } } }) => {
      const v = await mockPrisma.trade.findFirst();
      if (!v) return [];
      const ids = args?.where?.currencyId?.in ?? [];
      return ids.length > 0 ? ids.map((id) => ({ ...v, currencyId: id })) : [v];
    });
  });

  describe("processATRTrailingStops", () => {
    it("should return empty results when no ATR-enabled currencies", async () => {
      mockPrisma.currency.findMany.mockResolvedValue([]);

      const result = await processATRTrailingStops("bot-1", testCredentials);

      expect(result.results).toEqual([]);
      expect(result.triggeredStops).toEqual([]);
    });

    it("should return error for currency with incomplete ATR config", async () => {
      mockPrisma.currency.findMany.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          atrTrailingEnabled: true,
          atrPeriod: null,
          atrMultiplier: 2,
          atrClosePercent: 0.5,
        },
      ]);

      const result = await processATRTrailingStops("bot-1", testCredentials);

      expect(result.results).toHaveLength(1);
      expect(result.results[0].success).toBe(false);
      expect(result.results[0].action).toBe("error");
      expect(result.results[0].error).toContain("Missing atrPeriod");
    });

    it("should return none action when no open trade", async () => {
      mockPrisma.currency.findMany.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          atrTrailingEnabled: true,
          atrPeriod: 14,
          atrMultiplier: 2,
          atrClosePercent: 0.5,
        },
      ]);
      mockPrisma.trade.findFirst.mockResolvedValue(null);

      const result = await processATRTrailingStops("bot-1", testCredentials);

      expect(result.results).toHaveLength(1);
      expect(result.results[0].success).toBe(true);
      expect(result.results[0].action).toBe("none");
      expect(result.results[0].message).toContain("No open trade");
    });

    it("should handle triggered stop order", async () => {
      mockPrisma.currency.findMany.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          atrTrailingEnabled: true,
          atrPeriod: 14,
          atrMultiplier: 2,
          atrClosePercent: 0.5,
        },
      ]);
      mockPrisma.trade.findFirst.mockResolvedValue({
        id: "trade-1",
        type: "LONG",
        entryPrice: 50000,
        quantity: 0.1,
        remainingQuantity: 0.1,
        extremePrice: 52000,
        atrStopPrice: 49000,
        atrStopOrderId: "order-123",
        atrStopTriggered: false,
      });
      mockCheckStopOrderFilled.mockResolvedValue(true);
      mockGetCurrentPrice.mockResolvedValue(48500);
      mockGetPosition.mockResolvedValue({ szi: "0.05" });
      mockPrisma.partialClose.create.mockResolvedValue({});
      mockPrisma.partialClose.findMany.mockResolvedValue([
        { profitPercent: -3, profitUsd: -150, quantity: 0.05 },
      ]);
      mockPrisma.trade.update.mockResolvedValue({});

      const result = await processATRTrailingStops("bot-1", testCredentials);

      expect(result.results).toHaveLength(1);
      expect(result.results[0].success).toBe(true);
      expect(result.results[0].action).toBe("triggered");
      expect(result.triggeredStops).toHaveLength(1);
      expect(result.triggeredStops[0].symbol).toBe("BTC");
    });

    it("should set atrStopTriggered when stop triggers", async () => {
      // #given
      mockPrisma.currency.findMany.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          atrTrailingEnabled: true,
          atrPeriod: 14,
          atrMultiplier: 2,
          atrClosePercent: 0.5,
        },
      ]);
      mockPrisma.trade.findFirst.mockResolvedValue({
        id: "trade-1",
        type: "LONG",
        entryPrice: 50000,
        quantity: 0.1,
        remainingQuantity: 0.1,
        extremePrice: 52000,
        atrStopPrice: 49000,
        atrStopOrderId: "order-123",
        atrStopTriggered: false,
      });
      mockCheckStopOrderFilled.mockResolvedValue(true);
      mockGetCurrentPrice.mockResolvedValue(48500);
      mockGetPosition.mockResolvedValue({ szi: "0.05" });
      mockPrisma.partialClose.create.mockResolvedValue({});
      mockPrisma.partialClose.findMany.mockResolvedValue([
        { profitPercent: -3, profitUsd: -150, quantity: 0.05 },
      ]);
      mockPrisma.trade.update.mockResolvedValue({});

      // #when
      await processATRTrailingStops("bot-1", testCredentials);

      // #then
      expect(mockPrisma.trade.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            atrStopTriggered: true,
          }),
        })
      );
    });

    it("should skip re-placing stop when atrStopTriggered is true", async () => {
      // #given
      mockPrisma.currency.findMany.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          atrTrailingEnabled: true,
          atrPeriod: 14,
          atrMultiplier: 2,
          atrClosePercent: 0.5,
        },
      ]);
      mockPrisma.trade.findFirst.mockResolvedValue({
        id: "trade-1",
        type: "LONG",
        entryPrice: 50000,
        quantity: 0.1,
        remainingQuantity: 0.05,
        extremePrice: 52000,
        atrStopPrice: null,
        atrStopOrderId: null,
        atrStopTriggered: true,
      });

      // #when
      const result = await processATRTrailingStops("bot-1", testCredentials);

      // #then
      expect(result.results).toHaveLength(1);
      expect(result.results[0].success).toBe(true);
      expect(result.results[0].action).toBe("none");
      expect(result.results[0].message).toContain("ATR stop already triggered");
      expect(mockGetDailyCandles).not.toHaveBeenCalled();
      expect(mockPlaceStopOrder).not.toHaveBeenCalled();
    });

    it("should return error when insufficient candle data", async () => {
      mockPrisma.currency.findMany.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          atrTrailingEnabled: true,
          atrPeriod: 14,
          atrMultiplier: 2,
          atrClosePercent: 0.5,
        },
      ]);
      mockPrisma.trade.findFirst.mockResolvedValue({
        id: "trade-1",
        type: "LONG",
        entryPrice: 50000,
        quantity: 0.1,
        remainingQuantity: 0.1,
        extremePrice: null,
        atrStopPrice: null,
        atrStopOrderId: null,
      });
      mockGetDailyCandles.mockResolvedValue([{ high: 51000, low: 49000, close: 50000 }]);

      const result = await processATRTrailingStops("bot-1", testCredentials);

      expect(result.results[0].success).toBe(false);
      expect(result.results[0].action).toBe("error");
      expect(result.results[0].error).toContain("Need at least 2 candles");
    });

    it("should return error when ATR is invalid", async () => {
      mockPrisma.currency.findMany.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          atrTrailingEnabled: true,
          atrPeriod: 14,
          atrMultiplier: 2,
          atrClosePercent: 0.5,
        },
      ]);
      mockPrisma.trade.findFirst.mockResolvedValue({
        id: "trade-1",
        type: "LONG",
        entryPrice: 50000,
        quantity: 0.1,
        remainingQuantity: 0.1,
        extremePrice: null,
        atrStopPrice: null,
        atrStopOrderId: null,
      });
      mockGetDailyCandles.mockResolvedValue([
        { high: 50000, low: 50000, close: 50000 },
        { high: 50000, low: 50000, close: 50000 },
      ]);
      mockCalculateATR.mockReturnValue(0);

      const result = await processATRTrailingStops("bot-1", testCredentials);

      expect(result.results[0].success).toBe(false);
      expect(result.results[0].action).toBe("error");
      expect(result.results[0].error).toContain("ATR is 0");
    });

    it("should place new stop order for LONG position", async () => {
      mockPrisma.currency.findMany.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          atrTrailingEnabled: true,
          atrPeriod: 14,
          atrMultiplier: 2,
          atrClosePercent: 0.5,
        },
      ]);
      mockPrisma.trade.findFirst.mockResolvedValue({
        id: "trade-1",
        type: "LONG",
        entryPrice: 50000,
        quantity: 0.1,
        remainingQuantity: 0.1,
        extremePrice: null,
        atrStopPrice: null,
        atrStopOrderId: null,
      });
      // Need 3 candles: index 0 (2 days ago), index 1 (previous day - used), index 2 (today - ignored)
      mockGetDailyCandles.mockResolvedValue([
        { high: 50000, low: 48000, close: 49000 },
        { high: 52000, low: 50000, close: 51500 },
        { high: 51500, low: 51000, close: 51200 },
      ]);
      mockCalculateATR.mockReturnValue(1500);
      mockCalculateATRStopPrice.mockReturnValue(48500);
      mockPlaceStopOrder.mockResolvedValue({ success: true, orderId: "new-order-123" });
      mockPrisma.trade.update.mockResolvedValue({});

      const result = await processATRTrailingStops("bot-1", testCredentials);

      expect(result.results[0].success).toBe(true);
      expect(result.results[0].action).toBe("placed");
      expect(result.results[0].stopPrice).toBe(48500);
      expect(result.results[0].orderId).toBe("new-order-123");
      expect(mockPlaceStopOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          symbol: "BTC",
          isLong: true,
          sizeInCoins: 0.05,
        })
      );
    });

    it("should update existing stop order when extreme changes for LONG", async () => {
      mockPrisma.currency.findMany.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          atrTrailingEnabled: true,
          atrPeriod: 14,
          atrMultiplier: 2,
          atrClosePercent: 0.5,
        },
      ]);
      mockPrisma.trade.findFirst.mockResolvedValue({
        id: "trade-1",
        type: "LONG",
        entryPrice: 50000,
        quantity: 0.1,
        remainingQuantity: 0.1,
        extremePrice: 51000,
        atrStopPrice: 48000,
        atrStopOrderId: "old-order-123",
      });
      mockCheckStopOrderFilled.mockResolvedValue(false);
      // Need 3 candles: previous day (index 1) has new high that should update extreme
      mockGetDailyCandles.mockResolvedValue([
        { high: 51000, low: 49000, close: 50000 },
        { high: 53000, low: 51000, close: 52500 },
        { high: 52500, low: 52000, close: 52200 },
      ]);
      mockCalculateATR.mockReturnValue(1500);
      mockCalculateATRStopPrice.mockReturnValue(50000);
      mockCancelOrder.mockResolvedValue({ success: true });
      mockPlaceStopOrder.mockResolvedValue({ success: true, orderId: "updated-order-456" });
      mockPrisma.trade.update.mockResolvedValue({});

      const result = await processATRTrailingStops("bot-1", testCredentials);

      expect(result.results[0].success).toBe(true);
      expect(result.results[0].action).toBe("updated");
      expect(mockCancelOrder).toHaveBeenCalledWith({
        symbol: "BTC",
        orderId: "old-order-123",
        credentials: testCredentials,
      });
    });

    it("should not update when stop price unchanged", async () => {
      mockPrisma.currency.findMany.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          atrTrailingEnabled: true,
          atrPeriod: 14,
          atrMultiplier: 2,
          atrClosePercent: 0.5,
        },
      ]);
      mockPrisma.trade.findFirst.mockResolvedValue({
        id: "trade-1",
        type: "LONG",
        entryPrice: 50000,
        quantity: 0.1,
        remainingQuantity: 0.1,
        extremePrice: 52000,
        atrStopPrice: 49000,
        atrStopOrderId: "existing-order",
      });
      mockCheckStopOrderFilled.mockResolvedValue(false);
      // Previous day (index 1) has high of 52000 which matches current extreme
      mockGetDailyCandles.mockResolvedValue([
        { high: 51000, low: 49000, close: 50000 },
        { high: 52000, low: 50000, close: 51500 },
        { high: 51500, low: 51000, close: 51200 },
      ]);
      mockCalculateATR.mockReturnValue(1500);
      mockCalculateATRStopPrice.mockReturnValue(49000);

      const result = await processATRTrailingStops("bot-1", testCredentials);

      expect(result.results[0].success).toBe(true);
      expect(result.results[0].action).toBe("none");
      expect(mockCancelOrder).not.toHaveBeenCalled();
      expect(mockPlaceStopOrder).not.toHaveBeenCalled();
    });

    it("should handle cancel order failure", async () => {
      mockPrisma.currency.findMany.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          atrTrailingEnabled: true,
          atrPeriod: 14,
          atrMultiplier: 2,
          atrClosePercent: 0.5,
        },
      ]);
      mockPrisma.trade.findFirst.mockResolvedValue({
        id: "trade-1",
        type: "LONG",
        entryPrice: 50000,
        quantity: 0.1,
        remainingQuantity: 0.1,
        extremePrice: 51000,
        atrStopPrice: 48000,
        atrStopOrderId: "old-order-123",
      });
      mockCheckStopOrderFilled.mockResolvedValue(false);
      mockGetDailyCandles.mockResolvedValue([
        { high: 51000, low: 49000, close: 50000 },
        { high: 53000, low: 51000, close: 52500 },
        { high: 52500, low: 52000, close: 52200 },
      ]);
      mockCalculateATR.mockReturnValue(1500);
      mockCalculateATRStopPrice.mockReturnValue(50000);
      mockCancelOrder.mockResolvedValue({ success: false, error: "Order not found" });

      const result = await processATRTrailingStops("bot-1", testCredentials);

      expect(result.results[0].success).toBe(false);
      expect(result.results[0].action).toBe("error");
      expect(result.results[0].error).toBe("Order not found");
    });

    it("should handle place stop order failure", async () => {
      mockPrisma.currency.findMany.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          atrTrailingEnabled: true,
          atrPeriod: 14,
          atrMultiplier: 2,
          atrClosePercent: 0.5,
        },
      ]);
      mockPrisma.trade.findFirst.mockResolvedValue({
        id: "trade-1",
        type: "LONG",
        entryPrice: 50000,
        quantity: 0.1,
        remainingQuantity: 0.1,
        extremePrice: null,
        atrStopPrice: null,
        atrStopOrderId: null,
      });
      mockGetDailyCandles.mockResolvedValue([
        { high: 50000, low: 48000, close: 49000 },
        { high: 52000, low: 50000, close: 51500 },
        { high: 51500, low: 51000, close: 51200 },
      ]);
      mockCalculateATR.mockReturnValue(1500);
      mockCalculateATRStopPrice.mockReturnValue(48500);
      mockPlaceStopOrder.mockResolvedValue({ success: false, error: "Insufficient margin" });

      const result = await processATRTrailingStops("bot-1", testCredentials);

      expect(result.results[0].success).toBe(false);
      expect(result.results[0].action).toBe("error");
      expect(result.results[0].error).toBe("Insufficient margin");
    });

    it("should handle SHORT position correctly", async () => {
      mockPrisma.currency.findMany.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          atrTrailingEnabled: true,
          atrPeriod: 14,
          atrMultiplier: 2,
          atrClosePercent: 0.5,
        },
      ]);
      mockPrisma.trade.findFirst.mockResolvedValue({
        id: "trade-1",
        type: "SHORT",
        entryPrice: 50000,
        quantity: 0.1,
        remainingQuantity: 0.1,
        extremePrice: 48000,
        atrStopPrice: null,
        atrStopOrderId: null,
      });
      // For SHORT: previous day (index 1) has low of 47000 which is lower than current extreme (48000)
      mockGetDailyCandles.mockResolvedValue([
        { high: 50000, low: 48000, close: 49000 },
        { high: 49000, low: 47000, close: 47500 },
        { high: 47800, low: 47200, close: 47400 },
      ]);
      mockCalculateATR.mockReturnValue(1500);
      mockCalculateATRStopPrice.mockReturnValue(50000);
      mockPlaceStopOrder.mockResolvedValue({ success: true, orderId: "short-stop-123" });
      mockPrisma.trade.update.mockResolvedValue({});

      const result = await processATRTrailingStops("bot-1", testCredentials);

      expect(mockPlaceStopOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          symbol: "BTC",
          isLong: false,
        })
      );
    });

    it("should close trade fully when position is zero", async () => {
      mockPrisma.currency.findMany.mockResolvedValue([
        {
          id: "btc-id",
          botId: "bot-1",
          symbol: "BTC",
          atrTrailingEnabled: true,
          atrPeriod: 14,
          atrMultiplier: 2,
          atrClosePercent: 1.0,
        },
      ]);
      mockPrisma.trade.findFirst.mockResolvedValue({
        id: "trade-1",
        type: "LONG",
        entryPrice: 50000,
        quantity: 0.1,
        remainingQuantity: 0.1,
        extremePrice: 52000,
        atrStopPrice: 49000,
        atrStopOrderId: "order-123",
      });
      mockCheckStopOrderFilled.mockResolvedValue(true);
      mockGetCurrentPrice.mockResolvedValue(48500);
      mockGetPosition.mockResolvedValue({ szi: "0" });
      mockPrisma.partialClose.create.mockResolvedValue({});
      mockPrisma.partialClose.findMany.mockResolvedValue([
        { profitPercent: -3, profitUsd: -150, quantity: 0.1 },
      ]);
      mockPrisma.trade.update.mockResolvedValue({});

      const result = await processATRTrailingStops("bot-1", testCredentials);

      expect(mockPrisma.trade.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: "CLOSED",
            closedAt: expect.any(Date),
          }),
        })
      );
    });
  });

  describe("placeInitialATRStop", () => {
    const baseCurrency = {
      id: "btc-id",
      symbol: "BTC",
      atrTrailingEnabled: true,
      atrPeriod: 14,
      atrMultiplier: 2,
      atrClosePercent: 0.5,
    };

    const baseTrade = {
      id: "trade-1",
      type: "LONG" as const,
      entryPrice: 50000,
      quantity: 0.1,
      remainingQuantity: 0.1,
      extremePrice: null,
      atrStopPrice: null,
      atrStopOrderId: null,
      atrStopTriggered: false,
    };

    it("should return error for incomplete ATR config", async () => {
      const incompleteCurrency = { ...baseCurrency, atrPeriod: null };

      const result = await placeInitialATRStop(incompleteCurrency, baseTrade, testCredentials);

      expect(result.success).toBe(false);
      expect(result.action).toBe("error");
      expect(result.error).toContain("Missing atrPeriod");
    });

    it("should return error when insufficient candle data", async () => {
      mockGetDailyCandles.mockResolvedValue([{ high: 51000, low: 49000, close: 50000 }]);

      const result = await placeInitialATRStop(baseCurrency, baseTrade, testCredentials);

      expect(result.success).toBe(false);
      expect(result.action).toBe("error");
      expect(result.error).toContain("Need at least 2 candles");
    });

    it("should return error when ATR is invalid", async () => {
      mockGetDailyCandles.mockResolvedValue([
        { high: 50000, low: 50000, close: 50000 },
        { high: 50000, low: 50000, close: 50000 },
      ]);
      mockCalculateATR.mockReturnValue(0);

      const result = await placeInitialATRStop(baseCurrency, baseTrade, testCredentials);

      expect(result.success).toBe(false);
      expect(result.action).toBe("error");
      expect(result.error).toContain("ATR is 0");
    });

    it("should place initial stop order successfully", async () => {
      mockGetDailyCandles.mockResolvedValue([
        { high: 50000, low: 48000, close: 49000 },
        { high: 52000, low: 50000, close: 51000 },
        { high: 51000, low: 50500, close: 50800 },
      ]);
      mockCalculateATR.mockReturnValue(1500);
      mockCalculateATRStopPrice.mockReturnValue(47000);
      mockPlaceStopOrder.mockResolvedValue({ success: true, orderId: "initial-stop-123" });
      mockPrisma.trade.update.mockResolvedValue({});

      const result = await placeInitialATRStop(baseCurrency, baseTrade, testCredentials);

      expect(result.success).toBe(true);
      expect(result.action).toBe("placed");
      expect(result.stopPrice).toBe(47000);
      expect(result.orderId).toBe("initial-stop-123");
      expect(mockPrisma.trade.update).toHaveBeenCalledWith({
        where: { id: "trade-1" },
        data: {
          extremePrice: 50000,
          atrStopPrice: 47000,
          atrStopOrderId: "initial-stop-123",
        },
      });
    });

    it("should handle stop order placement failure", async () => {
      mockGetDailyCandles.mockResolvedValue([
        { high: 50000, low: 48000, close: 49000 },
        { high: 52000, low: 50000, close: 51000 },
        { high: 51000, low: 50500, close: 50800 },
      ]);
      mockCalculateATR.mockReturnValue(1500);
      mockCalculateATRStopPrice.mockReturnValue(47000);
      mockPlaceStopOrder.mockResolvedValue({ success: false, error: "Market closed" });

      const result = await placeInitialATRStop(baseCurrency, baseTrade, testCredentials);

      expect(result.success).toBe(false);
      expect(result.action).toBe("error");
      expect(result.error).toBe("Market closed");
    });

    it("should use remainingQuantity when available", async () => {
      const tradeWithRemaining = { ...baseTrade, remainingQuantity: 0.08 };
      mockGetDailyCandles.mockResolvedValue([
        { high: 50000, low: 48000, close: 49000 },
        { high: 52000, low: 50000, close: 51000 },
        { high: 51000, low: 50500, close: 50800 },
      ]);
      mockCalculateATR.mockReturnValue(1500);
      mockCalculateATRStopPrice.mockReturnValue(47000);
      mockPlaceStopOrder.mockResolvedValue({ success: true, orderId: "stop-123" });
      mockPrisma.trade.update.mockResolvedValue({});

      await placeInitialATRStop(baseCurrency, tradeWithRemaining, testCredentials);

      expect(mockPlaceStopOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          sizeInCoins: 0.04,
        })
      );
    });
  });

  describe("cancelATRStopForTrade", () => {
    it("should return success when no stop order exists", async () => {
      mockPrisma.trade.findUnique.mockResolvedValue({ atrStopOrderId: null });

      const result = await cancelATRStopForTrade("BTC", "trade-1", testCredentials);

      expect(result.success).toBe(true);
      expect(mockCancelOrder).not.toHaveBeenCalled();
    });

    it("should return success when trade not found", async () => {
      mockPrisma.trade.findUnique.mockResolvedValue(null);

      const result = await cancelATRStopForTrade("BTC", "nonexistent", testCredentials);

      expect(result.success).toBe(true);
    });

    it("should cancel order and clear atrStopOrderId", async () => {
      mockPrisma.trade.findUnique.mockResolvedValue({ atrStopOrderId: "order-123" });
      mockCancelOrder.mockResolvedValue({ success: true });
      mockPrisma.trade.update.mockResolvedValue({});

      const result = await cancelATRStopForTrade("BTC", "trade-1", testCredentials);

      expect(result.success).toBe(true);
      expect(mockCancelOrder).toHaveBeenCalledWith({
        symbol: "BTC",
        orderId: "order-123",
        credentials: testCredentials,
      });
      expect(mockPrisma.trade.update).toHaveBeenCalledWith({
        where: { id: "trade-1" },
        data: { atrStopOrderId: null },
      });
    });

    it("should return error when cancel fails", async () => {
      mockPrisma.trade.findUnique.mockResolvedValue({ atrStopOrderId: "order-123" });
      mockCancelOrder.mockResolvedValue({ success: false, error: "Order not found" });

      const result = await cancelATRStopForTrade("BTC", "trade-1", testCredentials);

      expect(result.success).toBe(false);
      expect(result.error).toBe("Order not found");
      expect(mockPrisma.trade.update).not.toHaveBeenCalled();
    });
  });

  describe("clearExtremeForDirectionChange", () => {
    it("should clear all ATR-related fields", async () => {
      mockPrisma.trade.update.mockResolvedValue({});

      await clearExtremeForDirectionChange("trade-1");

      expect(mockPrisma.trade.update).toHaveBeenCalledWith({
        where: { id: "trade-1" },
        data: {
          extremePrice: null,
          atrStopPrice: null,
          atrStopOrderId: null,
        },
      });
    });
  });
});
