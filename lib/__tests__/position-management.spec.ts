import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMockDb, resetMockDb } from "./mock-db";

const mockClosePosition = vi.fn();
const mockGetCurrentPrice = vi.fn();

vi.mock("../hyperliquid", () => ({
  closePosition: (...args: unknown[]) => mockClosePosition(...args),
  getCurrentPrice: (...args: unknown[]) => mockGetCurrentPrice(...args),
}));

const mockDb = createMockDb();

vi.mock("@/lib/db", () => ({
  db: mockDb,
}));

describe("position-management", () => {
  const testCredentials = {
    walletAddress: "0xtest",
    privateKey: "0xprivatekey",
  };

  const baseTrade = {
    id: "trade-1",
    entryPrice: 50000,
    walletBalance: 10000,
    quantity: 0.1,
    remainingQuantity: 0.1,
    leverage: 5,
  };

  const longPosition = {
    coin: "BTC",
    leverage: { type: "cross", value: 1 },
    szi: "0.1",
    entryPx: "50000",
    positionValue: "5000",
    unrealizedPnl: "500",
  };

  const shortPosition = {
    coin: "BTC",
    leverage: { type: "cross", value: 1 },
    szi: "-0.1",
    entryPx: "50000",
    positionValue: "5000",
    unrealizedPnl: "500",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    resetMockDb(mockDb);
    mockClosePosition.mockResolvedValue({ success: true });
    mockGetCurrentPrice.mockResolvedValue(55000);
    mockDb.orm.public.PartialClose.all.mockResolvedValue([]);
  });

  describe("closeExistingPosition", () => {
    it("should return error when closePosition fails", async () => {
      // #given
      mockClosePosition.mockResolvedValue({ success: false, error: "Insufficient balance" });

      // #when
      const { closeExistingPosition } = await import("../position-management");
      const result = await closeExistingPosition(
        "BTC",
        baseTrade,
        longPosition,
        10000,
        testCredentials
      );

      // #then
      expect(result.success).toBe(false);
      expect(result.message).toContain("Failed to close position");
      expect(result.error).toBe("Insufficient balance");
    });

    it("should close position successfully without trade record", async () => {
      // #given
      mockGetCurrentPrice.mockResolvedValue(55000);

      // #when
      const { closeExistingPosition } = await import("../position-management");
      const result = await closeExistingPosition(
        "BTC",
        null,
        longPosition,
        10000,
        testCredentials
      );

      // #then
      expect(result.success).toBe(true);
      expect(result.message).toContain("Closed BTC position at $55000.00");
      expect(mockDb.orm.public.PartialClose.create).not.toHaveBeenCalled();
      expect(mockDb.orm.public.Trade.updateFirst).not.toHaveBeenCalled();
    });

    it("should calculate profit for LONG position correctly", async () => {
      // #given
      mockGetCurrentPrice.mockResolvedValue(55000);
      mockDb.orm.public.PartialClose.all.mockResolvedValue([
        { profitPercent: 50, profitUsd: 500, quantity: 0.1 },
      ]);

      // #when
      const { closeExistingPosition } = await import("../position-management");
      await closeExistingPosition("BTC", baseTrade, longPosition, 10000, testCredentials);

      // #then
      expect(mockDb.orm.public.PartialClose.create).toHaveBeenCalledWith(
        expect.objectContaining({
          tradeId: "trade-1",
          quantity: 0.1,
          exitPrice: 55000,
          profitUsd: 500,
          profitPercent: 50,
        })
      );
    });

    it("should calculate profit for SHORT position correctly", async () => {
      // #given
      mockGetCurrentPrice.mockResolvedValue(45000);
      mockDb.orm.public.PartialClose.all.mockResolvedValue([
        { profitPercent: 50, profitUsd: 500, quantity: 0.1 },
      ]);

      // #when
      const { closeExistingPosition } = await import("../position-management");
      await closeExistingPosition("BTC", baseTrade, shortPosition, 10000, testCredentials);

      // #then
      expect(mockDb.orm.public.PartialClose.create).toHaveBeenCalledWith(
        expect.objectContaining({
          tradeId: "trade-1",
          quantity: 0.1,
          exitPrice: 45000,
          profitUsd: 500,
          profitPercent: 50,
        })
      );
    });

    it("should calculate loss for LONG position when price drops", async () => {
      // #given
      mockGetCurrentPrice.mockResolvedValue(45000);
      mockDb.orm.public.PartialClose.all.mockResolvedValue([
        { profitPercent: -50, profitUsd: -500, quantity: 0.1 },
      ]);

      // #when
      const { closeExistingPosition } = await import("../position-management");
      await closeExistingPosition("BTC", baseTrade, longPosition, 10000, testCredentials);

      // #then
      expect(mockDb.orm.public.PartialClose.create).toHaveBeenCalledWith(
        expect.objectContaining({
          profitUsd: -500,
          profitPercent: -50,
        })
      );
    });

    it("should use remainingQuantity when available", async () => {
      // #given
      const tradeWithPartialClose = {
        ...baseTrade,
        quantity: 0.2,
        remainingQuantity: 0.1,
      };
      mockGetCurrentPrice.mockResolvedValue(55000);
      mockDb.orm.public.PartialClose.all.mockResolvedValue([
        { profitPercent: 50, profitUsd: 500, quantity: 0.1 },
      ]);

      // #when
      const { closeExistingPosition } = await import("../position-management");
      await closeExistingPosition("BTC", tradeWithPartialClose, longPosition, 10000, testCredentials);

      // #then
      expect(mockDb.orm.public.PartialClose.create).toHaveBeenCalledWith(
        expect.objectContaining({
          quantity: 0.1,
        })
      );
    });

    it("should fallback to quantity when remainingQuantity is null", async () => {
      // #given
      const tradeWithNullRemaining = {
        ...baseTrade,
        remainingQuantity: null,
      };
      mockGetCurrentPrice.mockResolvedValue(55000);
      mockDb.orm.public.PartialClose.all.mockResolvedValue([
        { profitPercent: 50, profitUsd: 500, quantity: 0.1 },
      ]);

      // #when
      const { closeExistingPosition } = await import("../position-management");
      await closeExistingPosition("BTC", tradeWithNullRemaining, longPosition, 10000, testCredentials);

      // #then
      expect(mockDb.orm.public.PartialClose.create).toHaveBeenCalledWith(
        expect.objectContaining({
          quantity: 0.1,
        })
      );
    });

    it("should update trade with aggregated profit from all partial closes", async () => {
      // #given
      mockGetCurrentPrice.mockResolvedValue(55000);
      mockDb.orm.public.PartialClose.all.mockResolvedValue([
        { profitPercent: 30, profitUsd: 300, quantity: 0.05 },
        { profitPercent: 50, profitUsd: 500, quantity: 0.05 },
      ]);

      // #when
      const { closeExistingPosition } = await import("../position-management");
      await closeExistingPosition("BTC", baseTrade, longPosition, 10000, testCredentials);

      // #then
      expect(mockDb.orm.public.Trade.where).toHaveBeenCalledWith({ id: "trade-1" });
      expect(mockDb.orm.public.Trade.updateFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          status: "CLOSED",
          remainingQuantity: 0,
          exitPrice: 55000,
          profitUsd: 800,
          profitPercent: 40,
          closingBalance: 10000,
        })
      );
    });

    it("should handle partial closes with null profit values", async () => {
      // #given
      mockGetCurrentPrice.mockResolvedValue(55000);
      mockDb.orm.public.PartialClose.all.mockResolvedValue([
        { profitPercent: null, profitUsd: null, quantity: 0.05 },
        { profitPercent: 50, profitUsd: 500, quantity: 0.05 },
      ]);

      // #when
      const { closeExistingPosition } = await import("../position-management");
      await closeExistingPosition("BTC", baseTrade, longPosition, 10000, testCredentials);

      // #then
      expect(mockDb.orm.public.Trade.where).toHaveBeenCalledWith({ id: "trade-1" });
      expect(mockDb.orm.public.Trade.updateFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          profitUsd: 500,
          profitPercent: 50,
        })
      );
    });

    it("should set profitPercent to 0 when no valid partial closes", async () => {
      // #given
      mockGetCurrentPrice.mockResolvedValue(55000);
      mockDb.orm.public.PartialClose.all.mockResolvedValue([
        { profitPercent: null, profitUsd: null, quantity: 0.1 },
      ]);

      // #when
      const { closeExistingPosition } = await import("../position-management");
      await closeExistingPosition("BTC", baseTrade, longPosition, 10000, testCredentials);

      // #then
      expect(mockDb.orm.public.Trade.where).toHaveBeenCalledWith({ id: "trade-1" });
      expect(mockDb.orm.public.Trade.updateFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          profitPercent: 0,
        })
      );
    });

    it("should return success message with formatted exit price", async () => {
      // #given
      mockGetCurrentPrice.mockResolvedValue(55123.456);

      // #when
      const { closeExistingPosition } = await import("../position-management");
      const result = await closeExistingPosition("ETH", null, longPosition, 10000, testCredentials);

      // #then
      expect(result.success).toBe(true);
      expect(result.message).toBe("Closed ETH position at $55123.46");
    });

    it("should handle zero leverage gracefully", async () => {
      // #given - edge case where leverage might be 0
      const tradeWithZeroLeverage = {
        ...baseTrade,
        leverage: 0,
      };
      mockGetCurrentPrice.mockResolvedValue(55000);
      mockDb.orm.public.PartialClose.all.mockResolvedValue([
        { profitPercent: 0, profitUsd: 500, quantity: 0.1 },
      ]);

      // #when
      const { closeExistingPosition } = await import("../position-management");
      await closeExistingPosition("BTC", tradeWithZeroLeverage, longPosition, 10000, testCredentials);

      // #then
      expect(mockDb.orm.public.PartialClose.create).toHaveBeenCalledWith(
        expect.objectContaining({
          profitPercent: 0,
        })
      );
    });
  });
});
