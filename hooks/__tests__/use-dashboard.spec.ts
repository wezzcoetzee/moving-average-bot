// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useDashboard } from "../use-dashboard";
import type {
  Currency,
  Bot,
  Trade,
  TradeStats,
  WalletInfo,
  WalletSnapshot,
  PositionSnapshot,
  PositionSummary,
} from "@/types";

vi.mock("../use-visibility-polling", () => ({
  useVisibilityPolling: vi.fn(),
}));

describe("useDashboard", () => {
  const BOT_ID = "bot-1";
  const BASE = `/api/bots/${BOT_ID}`;

  const mockCurrencies: Currency[] = [
    {
      id: "curr-1",
      symbol: "BTC",
      name: "Bitcoin",
      strategy: "SINGLE_SMA",
      strategyConfig: { period: 50 },
      longLeverage: 3,
      shortLeverage: 2,
      marginAllocation: 1000,
      isActive: true,
      atrTrailingEnabled: false,
      atrPeriod: null,
      atrMultiplier: null,
      atrClosePercent: null,
    },
  ];

  const mockBot: Bot = {
    id: BOT_ID,
    name: "Test Bot",
    walletAddress: "0x123",
    isEnabled: true,
    maxLeverage: 5,
    lastRunAt: "2024-01-15T12:00:00Z",
    createdAt: "2024-01-01T00:00:00Z",
    discordWebhookUrl: null,
    discordNotifyOnRun: true,
  };

  const mockTrades: Trade[] = [
    {
      id: "trade-1",
      type: "LONG",
      status: "OPEN",
      entryPrice: 50000,
      exitPrice: null,
      movingAverageData: { value: 49000 },
      leverage: 3,
      profitPercent: null,
      profitUsd: null,
      walletBalance: 10000,
      closingBalance: null,
      quantity: 0.06,
      remainingQuantity: 0.06,
      openedAt: "2024-01-15T10:00:00Z",
      closedAt: null,
      extremePrice: null,
      atrStopPrice: null,
      atrStopOrderId: null,
      currency: {
        symbol: "BTC",
        name: "Bitcoin",
      },
    },
  ];

  const mockStats: TradeStats = {
    totalTrades: 10,
    winningTrades: 6,
    losingTrades: 4,
    winRate: 0.6,
    totalProfitPercent: 15.5,
    totalProfitUsd: 1550,
    averageProfitPercent: 1.55,
  };

  const mockWallet: WalletInfo = {
    configured: true,
    balance: 10000,
    positions: [
      {
        coin: "BTC",
        size: 0.06,
        entryPrice: 50000,
        positionValue: 3000,
        unrealizedPnl: 150,
      },
    ],
    walletAddress: "0x123",
  };

  const mockWalletHistory: WalletSnapshot[] = [
    {
      id: "snap-1",
      balance: 10000,
      timestamp: "2024-01-15T00:00:00Z",
    },
  ];

  const mockPositionHistory: PositionSnapshot[] = [
    {
      id: "pos-1",
      currencyId: "curr-1",
      positionType: "LONG",
      currentPrice: 50500,
      entryPrice: 50000,
      movingAverageData: { value: 49000 },
      unrealizedPnlUsd: 150,
      unrealizedPnlPct: 5,
      cumulativePnlUsd: 500,
      cumulativePnlPct: 5,
      walletBalance: 10000,
      positionSize: 0.06,
      positionValue: 3030,
      timestamp: "2024-01-15T12:00:00Z",
      currency: {
        symbol: "BTC",
        name: "Bitcoin",
      },
    },
  ];

  const mockPositionSummary: PositionSummary = {
    currencies: [
      {
        currencyId: "curr-1",
        symbol: "BTC",
        name: "Bitcoin",
        latestSnapshot: mockPositionHistory[0],
        totalRealizedPnlUsd: 500,
        totalRealizedPnlPct: 5,
        totalTrades: 5,
        winningTrades: 3,
      },
    ],
    overall: {
      cumulativePnlUsd: 500,
      cumulativePnlPct: 5,
      startingBalance: 10000,
      currentBalance: 10500,
      totalReturnPct: 5,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const mockFetchResponses = (responses: Record<string, unknown>) => {
    (global.fetch as ReturnType<typeof vi.fn>).mockImplementation(async (url: string) => {
      const urlStr = url.toString();

      if (urlStr.includes("/currencies")) {
        return {
          ok: responses.currencies !== undefined,
          json: async () => responses.currencies,
        };
      }
      if (urlStr === BASE) {
        return {
          ok: responses.bot !== undefined,
          json: async () => responses.bot,
        };
      }
      if (urlStr.includes("/trades/stats")) {
        return {
          ok: responses.stats !== undefined,
          json: async () => responses.stats,
        };
      }
      if (urlStr.includes("/trades")) {
        return {
          ok: responses.trades !== undefined,
          json: async () => responses.trades,
        };
      }
      if (urlStr.includes("/wallet/history")) {
        return {
          ok: responses.walletHistory !== undefined,
          json: async () => responses.walletHistory,
        };
      }
      if (urlStr.includes("/wallet")) {
        return {
          ok: responses.wallet !== undefined,
          json: async () => responses.wallet,
        };
      }
      if (urlStr.includes("/positions/history")) {
        return {
          ok: responses.positionHistory !== undefined,
          json: async () => responses.positionHistory,
        };
      }
      if (urlStr.includes("/positions/summary")) {
        return {
          ok: responses.positionSummary !== undefined,
          json: async () => responses.positionSummary,
        };
      }

      return { ok: false, json: async () => ({}) };
    });
  };

  describe("Happy Path - Initial data loading", () => {
    it("should initialize with loading state", () => {
      // #given hook is rendered
      mockFetchResponses({});

      // #when hook initializes
      const { result } = renderHook(() => useDashboard(BOT_ID));

      // #then initial state shows loading
      expect(result.current.loading).toBe(true);
      expect(result.current.currencies).toEqual([]);
      expect(result.current.trades).toEqual([]);
    });

    it("should fetch all dashboard data on mount", async () => {
      // #given all API endpoints return data
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: mockBot,
        trades: mockTrades,
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: mockWalletHistory,
        positionHistory: mockPositionHistory,
        positionSummary: mockPositionSummary,
      });

      // #when hook is rendered
      const { result } = renderHook(() => useDashboard(BOT_ID));

      // #then all data is fetched and loaded
      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.currencies).toEqual(mockCurrencies);
      expect(result.current.bot).toEqual(mockBot);
      expect(result.current.trades).toEqual(mockTrades);
      expect(result.current.stats).toEqual(mockStats);
      expect(result.current.wallet).toEqual(mockWallet);
      expect(result.current.walletHistory).toEqual(mockWalletHistory);
      expect(result.current.positionHistory).toEqual(mockPositionHistory);
      expect(result.current.positionSummary).toEqual(mockPositionSummary);
    });

    it("should call all API endpoints with correct parameters", async () => {
      // #given APIs are mocked
      mockFetchResponses({
        currencies: [],
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      // #when hook is rendered
      renderHook(() => useDashboard(BOT_ID));

      // #then all endpoints are called
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(`${BASE}/currencies`, expect.any(Object));
        expect(global.fetch).toHaveBeenCalledWith(BASE, expect.any(Object));
        expect(global.fetch).toHaveBeenCalledWith(`${BASE}/trades?limit=20`, expect.any(Object));
        expect(global.fetch).toHaveBeenCalledWith(`${BASE}/trades/stats`, expect.any(Object));
        expect(global.fetch).toHaveBeenCalledWith(`${BASE}/wallet`, expect.any(Object));
        expect(global.fetch).toHaveBeenCalledWith(`${BASE}/wallet/history?days=30`, expect.any(Object));
        expect(global.fetch).toHaveBeenCalledWith(`${BASE}/positions/history?days=90`, expect.any(Object));
        expect(global.fetch).toHaveBeenCalledWith(`${BASE}/positions/summary`, expect.any(Object));
      });
    });
  });

  describe("Currency Management - CRUD operations", () => {
    it("should add new currency successfully", async () => {
      // #given hook is loaded with initial data
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      const { result } = renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      // #when adding a new currency
      const newCurrency = {
        symbol: "ETH",
        name: "Ethereum",
        strategy: "SINGLE_SMA",
        strategyConfig: { period: 20 },
        longLeverage: 2,
        shortLeverage: 2,
        marginAllocation: 500,
        atrTrailingEnabled: false,
        atrPeriod: null,
        atrMultiplier: null,
        atrClosePercent: null,
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...newCurrency, id: "curr-2", isActive: true }),
      });

      await act(async () => {
        await result.current.addCurrency(newCurrency);
      });

      // #then POST request is made
      expect(global.fetch).toHaveBeenCalledWith(
        `${BASE}/currencies`,
        expect.objectContaining({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(newCurrency),
        })
      );
    });

    it("should toggle currency active state", async () => {
      // #given hook has currencies loaded
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      const { result } = renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(result.current.currencies[0]?.isActive).toBe(true);
      });

      // #when toggling currency
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      await act(async () => {
        await result.current.toggleCurrency("curr-1", false);
      });

      // #then PATCH request is made and local state updates
      expect(global.fetch).toHaveBeenCalledWith(
        `${BASE}/currencies/curr-1`,
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ isActive: false }),
        })
      );

      expect(result.current.currencies[0]?.isActive).toBe(false);
    });

    it("should edit currency settings", async () => {
      // #given hook has currencies loaded
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      const { result } = renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      // #when editing currency
      const updates = {
        name: "Bitcoin Updated",
        strategy: "SINGLE_SMA",
        strategyConfig: { period: 100 },
        longLeverage: 5,
        shortLeverage: 3,
        marginAllocation: 2000,
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        json: async () => updates,
      });

      await act(async () => {
        await result.current.editCurrency("curr-1", updates);
      });

      // #then PATCH request is made and state updates
      expect(global.fetch).toHaveBeenCalledWith(
        `${BASE}/currencies/curr-1`,
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify(updates),
        })
      );

      expect(result.current.currencies[0]?.name).toBe("Bitcoin Updated");
    });

    it("should delete currency", async () => {
      // #given hook has currencies loaded
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      const { result } = renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(result.current.currencies).toHaveLength(1);
      });

      // #when deleting currency
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      await act(async () => {
        await result.current.deleteCurrency("curr-1");
      });

      // #then DELETE request is made and currency removed from state
      expect(global.fetch).toHaveBeenCalledWith(`${BASE}/currencies/curr-1`, {
        method: "DELETE",
      });

      expect(result.current.currencies).toHaveLength(0);
    });

    it("should handle currency operation failures gracefully", async () => {
      // #given hook is loaded
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      const { result } = renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      // #when API call fails
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: "Failed" }),
      });

      // #then operation doesn't crash
      await act(async () => {
        await result.current.toggleCurrency("curr-1", false);
      });

      // #then state remains unchanged
      expect(result.current.currencies[0]?.isActive).toBe(true);
    });
  });

  describe("Position Management - Close operations", () => {
    it("should close position with default 100% percentage", async () => {
      // #given hook is loaded
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      const { result } = renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      // #when closing position
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: "Position closed" }),
      });

      let closeResult;
      await act(async () => {
        closeResult = await result.current.closePosition("BTC");
      });

      // #then POST request is made with 100% default
      expect(global.fetch).toHaveBeenCalledWith(
        `${BASE}/positions/close`,
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ symbol: "BTC", percentage: 100 }),
        })
      );

      expect(closeResult).toEqual({
        success: true,
        message: "Position closed",
        forcedFullClose: undefined,
      });
    });

    it("should close position with specified percentage", async () => {
      // #given hook is loaded
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      const { result } = renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      // #when closing 50% of position
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: "Closed 50% of position" }),
      });

      let closeResult;
      await act(async () => {
        closeResult = await result.current.closePosition("BTC", 50);
      });

      // #then POST request includes percentage
      expect(global.fetch).toHaveBeenCalledWith(
        `${BASE}/positions/close`,
        expect.objectContaining({
          body: JSON.stringify({ symbol: "BTC", percentage: 50 }),
        })
      );

      expect(closeResult).toEqual({
        success: true,
        message: "Closed 50% of position",
        forcedFullClose: undefined,
      });
    });

    it("should handle forced full close from API", async () => {
      // #given hook is loaded
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      const { result } = renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      // #when API forces full close despite partial request
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          message: "Position too small, closed fully",
          forcedFullClose: true,
        }),
      });

      let closeResult;
      await act(async () => {
        closeResult = await result.current.closePosition("BTC", 25);
      });

      // #then result indicates forced full close
      expect(closeResult).toEqual({
        success: true,
        message: "Position too small, closed fully",
        forcedFullClose: true,
      });
    });

    it("should close all positions", async () => {
      // #given hook is loaded
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      const { result } = renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      // #when closing all positions
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      await act(async () => {
        await result.current.closeAllPositions();
      });

      // #then POST request made with empty body
      expect(global.fetch).toHaveBeenCalledWith(
        `${BASE}/positions/close`,
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({}),
        })
      );
    });

    it("should handle position close failures", async () => {
      // #given hook is loaded
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      const { result } = renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      // #when close position fails
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: "Position not found" }),
      });

      let closeResult;
      await act(async () => {
        closeResult = await result.current.closePosition("BTC");
      });

      // #then error result is returned
      expect(closeResult).toEqual({
        success: false,
        message: "Position not found",
      });
    });

    it("should handle network errors during close", async () => {
      // #given hook is loaded
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      const { result } = renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      // #when network error occurs
      (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
        new Error("Network error")
      );

      let closeResult;
      await act(async () => {
        closeResult = await result.current.closePosition("BTC");
      });

      // #then generic error message returned
      expect(closeResult).toEqual({
        success: false,
        message: "Failed to close position",
      });
    });
  });

  describe("Data Refresh - Manual and automatic updates", () => {
    it("should refresh all data when refreshData is called", async () => {
      // #given hook is loaded with initial data
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      const { result } = renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      vi.clearAllMocks();

      // #when refreshData is called
      await act(async () => {
        await result.current.refreshData();
      });

      // #then all data endpoints are fetched again
      expect(global.fetch).toHaveBeenCalledWith(`${BASE}/currencies`, expect.any(Object));
      expect(global.fetch).toHaveBeenCalledWith(BASE, expect.any(Object));
      expect(global.fetch).toHaveBeenCalledWith(`${BASE}/trades?limit=20`, expect.any(Object));
      expect(global.fetch).toHaveBeenCalledWith(`${BASE}/wallet`, expect.any(Object));
    });

    it("should refresh data after successful operations", async () => {
      // #given hook is loaded
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      const { result } = renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      const fetchCallCount = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.length;

      // #when position is closed successfully
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: "Closed" }),
      });

      await act(async () => {
        await result.current.closePosition("BTC");
      });

      // #then data is refreshed (additional fetch calls made)
      expect((global.fetch as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(
        fetchCallCount + 1
      );
    });
  });

  describe("Abort Controller - Request cancellation", () => {
    it("should abort pending requests on unmount", async () => {
      // #given hook is mounted with slow API responses
      let abortSignal: AbortSignal | undefined;

      (global.fetch as ReturnType<typeof vi.fn>).mockImplementation(async (_url, options) => {
        abortSignal = options?.signal;
        return new Promise(() => {
          // Never resolve to simulate slow request
        });
      });

      // #when hook unmounts before requests complete
      const { unmount } = renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(abortSignal).toBeDefined();
      });

      unmount();

      // #then abort signal is triggered
      await waitFor(() => {
        expect(abortSignal?.aborted).toBe(true);
      });
    });

    it("should ignore aborted fetch results", async () => {
      // #given fetch is aborted
      (global.fetch as ReturnType<typeof vi.fn>).mockImplementation(async (_url, options) => {
        if (options?.signal?.aborted) {
          throw new Error("AbortError");
        }

        return { ok: true, json: async () => [] };
      });

      // #when hook unmounts quickly
      const { result, unmount } = renderHook(() => useDashboard(BOT_ID));

      unmount();

      // #then loading state is not changed after abort
      expect(result.current.loading).toBe(true);
    });

    it("should handle AbortError without logging", async () => {
      // #given fetch throws AbortError
      const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      (global.fetch as ReturnType<typeof vi.fn>).mockImplementation(async () => {
        const error = new Error("Aborted");
        error.name = "AbortError";
        throw error;
      });

      // #when hook is rendered
      renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalled();
      });

      // #then AbortError is not logged
      expect(consoleErrorSpy).not.toHaveBeenCalledWith(
        expect.stringContaining("Error fetching data"),
        expect.anything()
      );

      consoleErrorSpy.mockRestore();
    });
  });

  describe("Partial API Failures - Resilient data loading", () => {
    it("should load successfully returned data even if some APIs fail", async () => {
      // #given some APIs succeed and some fail
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: undefined,
        trades: mockTrades,
        stats: undefined,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      // #when hook is rendered
      const { result } = renderHook(() => useDashboard(BOT_ID));

      // #then successful data is loaded
      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.currencies).toEqual(mockCurrencies);
      expect(result.current.trades).toEqual(mockTrades);
      expect(result.current.wallet).toEqual(mockWallet);

      // #then failed data remains null
      expect(result.current.bot).toBe(null);
      expect(result.current.stats).toBe(null);
    });

    it("should handle non-ok responses gracefully", async () => {
      // #given all APIs return non-ok status
      (global.fetch as ReturnType<typeof vi.fn>).mockImplementation(async () => {
        return { ok: false, json: async () => ({ error: "Failed" }) };
      });

      // #when hook is rendered
      const { result } = renderHook(() => useDashboard(BOT_ID));

      // #then no data is loaded but hook doesn't crash
      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.currencies).toEqual([]);
      expect(result.current.trades).toEqual([]);
      expect(result.current.bot).toBe(null);
    });
  });

  describe("Edge Cases - Empty and null states", () => {
    it("should handle empty arrays from APIs", async () => {
      // #given APIs return empty arrays
      mockFetchResponses({
        currencies: [],
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      // #when hook is rendered
      const { result } = renderHook(() => useDashboard(BOT_ID));

      // #then empty arrays are set correctly
      await waitFor(() => {
        expect(result.current.currencies).toEqual([]);
        expect(result.current.trades).toEqual([]);
        expect(result.current.walletHistory).toEqual([]);
      });
    });

    it("should handle null values in response data", async () => {
      // #given APIs return null for optional fields
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: { ...mockBot, lastRunAt: null },
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      // #when hook is rendered
      const { result } = renderHook(() => useDashboard(BOT_ID));

      // #then null values are preserved
      await waitFor(() => {
        expect(result.current.bot?.lastRunAt).toBe(null);
      });
    });
  });

  describe("Concurrent Operations - Race condition handling", () => {
    it("should handle multiple simultaneous currency operations", async () => {
      // #given hook is loaded
      mockFetchResponses({
        currencies: mockCurrencies,
        bot: mockBot,
        trades: [],
        stats: mockStats,
        wallet: mockWallet,
        walletHistory: [],
        positionHistory: [],
        positionSummary: mockPositionSummary,
      });

      const { result } = renderHook(() => useDashboard(BOT_ID));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      // #when multiple operations fire simultaneously
      (global.fetch as ReturnType<typeof vi.fn>).mockClear();
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: async () => ({}),
      });

      await act(async () => {
        await Promise.all([
          result.current.toggleCurrency("curr-1", false),
          result.current.editCurrency("curr-1", { name: "New Name", strategy: "SINGLE_SMA", strategyConfig: { period: 50 }, longLeverage: 3, shortLeverage: 2, marginAllocation: 1000 }),
        ]);
      });

      // #then both operations complete without error (2 PATCH calls)
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });
  });
});
