import { describe, it, expect, vi, beforeEach } from "vitest";

const mockPrisma = {
  trade: {
    findMany: vi.fn(),
  },
};

vi.mock("@/lib/db", () => ({
  prisma: mockPrisma,
}));

describe("trading-stats", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getTradingStats", () => {
    it("should return zero stats when no trades exist", async () => {
      // #given
      mockPrisma.trade.findMany.mockResolvedValue([]);

      // #when
      const { getTradingStats } = await import("../trading-stats");
      const stats = await getTradingStats("bot-1");

      // #then
      expect(stats.totalTrades).toBe(0);
      expect(stats.winningTrades).toBe(0);
      expect(stats.losingTrades).toBe(0);
      expect(stats.winRate).toBe(0);
      expect(stats.totalProfitPercent).toBe(0);
      expect(stats.totalProfitUsd).toBe(0);
      expect(stats.averageProfitPercent).toBe(0);
    });

    it("should calculate correct win rate with mixed results", async () => {
      // #given
      mockPrisma.trade.findMany.mockResolvedValue([
        { profitPercent: 5, profitUsd: 500 },
        { profitPercent: -3, profitUsd: -300 },
        { profitPercent: 10, profitUsd: 1000 },
        { profitPercent: -2, profitUsd: -200 },
        { profitPercent: 8, profitUsd: 800 },
      ]);

      // #when
      const { getTradingStats } = await import("../trading-stats");
      const stats = await getTradingStats("bot-1");

      // #then
      expect(stats.totalTrades).toBe(5);
      expect(stats.winningTrades).toBe(3);
      expect(stats.losingTrades).toBe(2);
      expect(stats.winRate).toBe(60);
    });

    it("should sum profits correctly", async () => {
      // #given
      mockPrisma.trade.findMany.mockResolvedValue([
        { profitPercent: 5, profitUsd: 500 },
        { profitPercent: -3, profitUsd: -300 },
        { profitPercent: 10, profitUsd: 1000 },
      ]);

      // #when
      const { getTradingStats } = await import("../trading-stats");
      const stats = await getTradingStats("bot-1");

      // #then
      expect(stats.totalProfitPercent).toBe(12);
      expect(stats.totalProfitUsd).toBe(1200);
      expect(stats.averageProfitPercent).toBe(4);
    });

    it("should treat null profit values as zero", async () => {
      // #given
      mockPrisma.trade.findMany.mockResolvedValue([
        { profitPercent: 5, profitUsd: 500 },
        { profitPercent: null, profitUsd: null },
        { profitPercent: -3, profitUsd: -300 },
      ]);

      // #when
      const { getTradingStats } = await import("../trading-stats");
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
      mockPrisma.trade.findMany.mockResolvedValue([
        { profitPercent: 5, profitUsd: 500 },
        { profitPercent: 10, profitUsd: 1000 },
        { profitPercent: 3, profitUsd: 300 },
      ]);

      // #when
      const { getTradingStats } = await import("../trading-stats");
      const stats = await getTradingStats("bot-1");

      // #then
      expect(stats.winRate).toBe(100);
      expect(stats.winningTrades).toBe(3);
      expect(stats.losingTrades).toBe(0);
    });

    it("should calculate 0% win rate when all trades unprofitable", async () => {
      // #given
      mockPrisma.trade.findMany.mockResolvedValue([
        { profitPercent: -5, profitUsd: -500 },
        { profitPercent: -10, profitUsd: -1000 },
      ]);

      // #when
      const { getTradingStats } = await import("../trading-stats");
      const stats = await getTradingStats("bot-1");

      // #then
      expect(stats.winRate).toBe(0);
      expect(stats.winningTrades).toBe(0);
      expect(stats.losingTrades).toBe(2);
    });

    it("should query only closed trades", async () => {
      // #given
      mockPrisma.trade.findMany.mockResolvedValue([]);

      // #when
      const { getTradingStats } = await import("../trading-stats");
      await getTradingStats("bot-1");

      // #then
      expect(mockPrisma.trade.findMany).toHaveBeenCalledWith({
        where: { status: "CLOSED", currency: { botId: "bot-1" } },
        orderBy: { closedAt: "desc" },
      });
    });

    it("should not count zero profit as winning or losing", async () => {
      // #given
      mockPrisma.trade.findMany.mockResolvedValue([
        { profitPercent: 0, profitUsd: 0 },
        { profitPercent: 5, profitUsd: 500 },
      ]);

      // #when
      const { getTradingStats } = await import("../trading-stats");
      const stats = await getTradingStats("bot-1");

      // #then
      expect(stats.totalTrades).toBe(2);
      expect(stats.winningTrades).toBe(1);
      expect(stats.losingTrades).toBe(0);
    });
  });
});
