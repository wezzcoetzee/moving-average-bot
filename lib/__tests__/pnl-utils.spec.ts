import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMockDb, resetMockDb } from "./mock-db";

const mockDb = createMockDb();

vi.mock("@/lib/db", () => ({
  db: mockDb,
}));

describe("pnl-utils", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetMockDb(mockDb);
  });

  describe("aggregatePnL", () => {
    it("should return zeros for empty array", async () => {
      // #given
      const partialCloses: { quantity: number; profitPercent: number | null; profitUsd: number | null }[] = [];

      // #when
      const { aggregatePnL } = await import("../pnl-utils");
      const result = aggregatePnL(partialCloses);

      // #then
      expect(result.totalProfitUsd).toBe(0);
      expect(result.totalProfitPercent).toBe(0);
    });

    it("should sum profit USD correctly", async () => {
      // #given
      const partialCloses = [
        { quantity: 0.1, profitPercent: 10, profitUsd: 100 },
        { quantity: 0.2, profitPercent: 20, profitUsd: 400 },
      ];

      // #when
      const { aggregatePnL } = await import("../pnl-utils");
      const result = aggregatePnL(partialCloses);

      // #then
      expect(result.totalProfitUsd).toBe(500);
    });

    it("should calculate weighted average profit percent", async () => {
      // #given
      const partialCloses = [
        { quantity: 0.1, profitPercent: 10, profitUsd: 100 },
        { quantity: 0.1, profitPercent: 20, profitUsd: 200 },
      ];

      // #when
      const { aggregatePnL } = await import("../pnl-utils");
      const result = aggregatePnL(partialCloses);

      // #then
      expect(result.totalProfitPercent).toBe(15);
    });

    it("should weight by quantity correctly", async () => {
      // #given
      const partialCloses = [
        { quantity: 0.1, profitPercent: 10, profitUsd: 100 },
        { quantity: 0.3, profitPercent: 30, profitUsd: 900 },
      ];

      // #when
      const { aggregatePnL } = await import("../pnl-utils");
      const result = aggregatePnL(partialCloses);

      // #then
      expect(result.totalProfitPercent).toBe(25);
    });

    it("should handle null profitUsd as zero", async () => {
      // #given
      const partialCloses = [
        { quantity: 0.1, profitPercent: 10, profitUsd: null },
        { quantity: 0.1, profitPercent: 20, profitUsd: 200 },
      ];

      // #when
      const { aggregatePnL } = await import("../pnl-utils");
      const result = aggregatePnL(partialCloses);

      // #then
      expect(result.totalProfitUsd).toBe(200);
    });

    it("should skip null profitPercent in weighted average", async () => {
      // #given
      const partialCloses = [
        { quantity: 0.1, profitPercent: null, profitUsd: 100 },
        { quantity: 0.1, profitPercent: 20, profitUsd: 200 },
      ];

      // #when
      const { aggregatePnL } = await import("../pnl-utils");
      const result = aggregatePnL(partialCloses);

      // #then
      expect(result.totalProfitPercent).toBe(20);
    });

    it("should return zero percent when all profitPercent are null", async () => {
      // #given
      const partialCloses = [
        { quantity: 0.1, profitPercent: null, profitUsd: 100 },
        { quantity: 0.2, profitPercent: null, profitUsd: 200 },
      ];

      // #when
      const { aggregatePnL } = await import("../pnl-utils");
      const result = aggregatePnL(partialCloses);

      // #then
      expect(result.totalProfitPercent).toBe(0);
      expect(result.totalProfitUsd).toBe(300);
    });

    it("should handle negative profits", async () => {
      // #given
      const partialCloses = [
        { quantity: 0.1, profitPercent: -10, profitUsd: -100 },
        { quantity: 0.1, profitPercent: 30, profitUsd: 300 },
      ];

      // #when
      const { aggregatePnL } = await import("../pnl-utils");
      const result = aggregatePnL(partialCloses);

      // #then
      expect(result.totalProfitUsd).toBe(200);
      expect(result.totalProfitPercent).toBe(10);
    });
  });

  describe("getAggregatedPnLForTrade", () => {
    it("should fetch partial closes and aggregate", async () => {
      // #given
      const tradeId = "trade-123";
      mockDb.orm.public.PartialClose.all.mockResolvedValue([
        { quantity: 0.1, profitPercent: 10, profitUsd: 100 },
        { quantity: 0.1, profitPercent: 20, profitUsd: 200 },
      ]);

      // #when
      const { getAggregatedPnLForTrade } = await import("../pnl-utils");
      const result = await getAggregatedPnLForTrade(tradeId);

      // #then
      expect(mockDb.orm.public.PartialClose.where).toHaveBeenCalledWith({ tradeId });
      expect(mockDb.orm.public.PartialClose.select).toHaveBeenCalledWith(
        "quantity",
        "profitPercent",
        "profitUsd"
      );
      expect(result.totalProfitUsd).toBe(300);
      expect(result.totalProfitPercent).toBe(15);
    });

    it("should return zeros when no partial closes exist", async () => {
      // #given
      mockDb.orm.public.PartialClose.all.mockResolvedValue([]);

      // #when
      const { getAggregatedPnLForTrade } = await import("../pnl-utils");
      const result = await getAggregatedPnLForTrade("trade-123");

      // #then
      expect(result.totalProfitUsd).toBe(0);
      expect(result.totalProfitPercent).toBe(0);
    });
  });
});
