import { describe, it, expect, vi, beforeEach } from "vitest";

const {
  mockAllMids,
  mockCandleSnapshot,
  mockClearinghouseState,
  mockMeta,
  mockUpdateLeverage,
  mockOrder,
  mockPrivateKeyToAccount,
} = vi.hoisted(() => {
  return {
    mockAllMids: vi.fn(),
    mockCandleSnapshot: vi.fn(),
    mockClearinghouseState: vi.fn(),
    mockMeta: vi.fn(),
    mockUpdateLeverage: vi.fn(),
    mockOrder: vi.fn(),
    mockPrivateKeyToAccount: vi.fn(),
  };
});

vi.mock("@nktkas/hyperliquid", () => {
  return {
    HttpTransport: class MockHttpTransport { },
    InfoClient: class MockInfoClient {
      allMids = mockAllMids;
      candleSnapshot = mockCandleSnapshot;
      clearinghouseState = mockClearinghouseState;
      meta = mockMeta;
    },
    ExchangeClient: class MockExchangeClient {
      updateLeverage = mockUpdateLeverage;
      order = mockOrder;
    },
  };
});

vi.mock("@nktkas/hyperliquid/utils", () => ({
  formatPrice: (price: number) => price.toFixed(2),
}));

vi.mock("viem/accounts", () => ({
  privateKeyToAccount: (...args: unknown[]) => mockPrivateKeyToAccount(...args),
}));

import { createMockDb } from "./mock-db";
const mockDb = createMockDb();

vi.mock("@/lib/db", () => ({
  db: mockDb,
}));

import {
  calculateSMA,
  isWalletConfigured,
  getCurrentPrice,
  getHistoricalPrices,
  getMarketMeta,
  getAssetIndex,
  getUserState,
  getWalletBalance,
  getPosition,
  openPosition,
  closePosition,
  getCredentials,
  type UserCredentials,
} from "../hyperliquid";

describe("hyperliquid", () => {
  describe("calculateSMA", () => {
    it("should return 0 for empty array", () => {
      expect(calculateSMA([])).toBe(0);
    });

    it("should calculate correct SMA for single value", () => {
      expect(calculateSMA([100])).toBe(100);
    });

    it("should calculate correct SMA for multiple values", () => {
      const prices = [100, 200, 300];
      expect(calculateSMA(prices)).toBe(200);
    });

    it("should calculate correct SMA for realistic price data", () => {
      const prices = [50000, 51000, 52000, 49000, 53000];
      const expected = (50000 + 51000 + 52000 + 49000 + 53000) / 5;
      expect(calculateSMA(prices)).toBe(expected);
    });

    it("should handle decimal values", () => {
      const prices = [100.5, 200.25, 300.75];
      const expected = (100.5 + 200.25 + 300.75) / 3;
      expect(calculateSMA(prices)).toBeCloseTo(expected, 10);
    });

    it("should handle large datasets", () => {
      const prices = Array(200)
        .fill(0)
        .map((_, i) => 50000 + i * 100);
      const sum = prices.reduce((a, b) => a + b, 0);
      const expected = sum / prices.length;
      expect(calculateSMA(prices)).toBe(expected);
    });
  });

  describe("isWalletConfigured", () => {
    it("should return true when credentials are provided", () => {
      const credentials: UserCredentials = {
        walletAddress: "0x1234567890abcdef",
        privateKey: "0xprivatekey123",
        maxLeverage: 5,
      };
      expect(isWalletConfigured(credentials)).toBe(true);
    });

    it("should return false when credentials have empty wallet address", () => {
      const credentials: UserCredentials = {
        walletAddress: "",
        privateKey: "0xprivatekey123",
        maxLeverage: 5,
      };
      expect(isWalletConfigured(credentials)).toBe(false);
    });

    it("should return false when credentials have empty private key", () => {
      const credentials: UserCredentials = {
        walletAddress: "0x1234567890abcdef",
        privateKey: "",
        maxLeverage: 5,
      };
      expect(isWalletConfigured(credentials)).toBe(false);
    });

    it("should return false when no credentials provided", () => {
      expect(isWalletConfigured()).toBe(false);
    });
  });

  describe("getCredentials", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      mockPrivateKeyToAccount.mockReturnValue({ address: "0xderived" });
    });

    it("should throw when HYPERLIQUID_PRIVATE_KEY is not set", async () => {
      // #given
      delete process.env.HYPERLIQUID_PRIVATE_KEY;

      // #when / #then
      await expect(getCredentials()).rejects.toThrow("HYPERLIQUID_PRIVATE_KEY environment variable is not set");
    });

    it("should derive wallet address from private key via privateKeyToAccount", async () => {
      // #given
      process.env.HYPERLIQUID_PRIVATE_KEY = "0xdeadbeef";

      // #when
      const credentials = await getCredentials();

      // #then
      expect(mockPrivateKeyToAccount).toHaveBeenCalledWith("0xdeadbeef");
      expect(credentials.walletAddress).toBe("0xderived");
      expect(credentials.privateKey).toBe("0xdeadbeef");
    });

    it("should use default maxLeverage of 5", async () => {
      // #given
      process.env.HYPERLIQUID_PRIVATE_KEY = "0xdeadbeef";

      // #when
      const credentials = await getCredentials();

      // #then
      expect(credentials.maxLeverage).toBe(5);
    });
  });
});

describe("hyperliquid API functions", () => {
  const testCredentials: UserCredentials = {
    walletAddress: "0xtest123",
    privateKey: "0xprivatekey",
    maxLeverage: 5,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getCurrentPrice", () => {
    it("should return price for valid symbol", async () => {
      // #given
      mockAllMids.mockResolvedValue({ BTC: "50000.00", ETH: "3000.00" });

      // #when
      const price = await getCurrentPrice("BTC");

      // #then
      expect(price).toBe(50000);
    });

    it("should throw error for unknown symbol", async () => {
      // #given
      mockAllMids.mockResolvedValue({ BTC: "50000.00" });

      // #when / #then
      await expect(getCurrentPrice("UNKNOWN")).rejects.toThrow(
        "Price not found for symbol: UNKNOWN"
      );
    });

  });

  describe("getHistoricalPrices", () => {
    it("should return closing prices from candles", async () => {
      // #given
      mockCandleSnapshot.mockResolvedValue([
          { t: 1000, c: "50000", o: "49000", h: "51000", l: "48000" },
          { t: 2000, c: "51000", o: "50000", h: "52000", l: "49000" },
          { t: 3000, c: "52000", o: "51000", h: "53000", l: "50000" },
        ]);

      // #when
      const prices = await getHistoricalPrices("BTC", 3);

      // #then
      expect(prices).toEqual([50000, 51000, 52000]);
    });

    it("should handle empty candle data", async () => {
      // #given
      mockCandleSnapshot.mockResolvedValue([]);

      // #when
      const prices = await getHistoricalPrices("BTC", 3);

      // #then
      expect(prices).toEqual([]);
    });

    it("should request daily candles for the symbol over the given window", async () => {
      // #given
      mockCandleSnapshot.mockResolvedValue([{ t: 1000, c: "3000", o: "2900", h: "3100", l: "2800" }]);

      // #when
      await getHistoricalPrices("ETH", 7);

      // #then
      const [args] = mockCandleSnapshot.mock.calls[0];
      expect(args.coin).toBe("ETH");
      expect(args.interval).toBe("1d");
      expect(args.endTime - args.startTime).toBe(7 * 24 * 60 * 60 * 1000);
    });
  });

  describe("getMarketMeta", () => {
    it("should return market metadata", async () => {
      // #given
      const mockMetaData = {
        universe: [
          { name: "BTC", szDecimals: 4, maxLeverage: 50 },
          { name: "ETH", szDecimals: 3, maxLeverage: 50 },
        ],
      };
      mockMeta.mockResolvedValue(mockMetaData);

      // #when
      const meta = await getMarketMeta();

      // #then
      expect(meta.universe).toHaveLength(2);
      expect(meta.universe[0].name).toBe("BTC");
    });
  });

  describe("getAssetIndex", () => {
    it("should return correct index for existing asset", async () => {
      // #given
      mockMeta.mockResolvedValue({
        universe: [
          { name: "BTC", szDecimals: 4, maxLeverage: 50 },
          { name: "ETH", szDecimals: 3, maxLeverage: 50 },
          { name: "SOL", szDecimals: 2, maxLeverage: 20 },
        ],
      });

      // #when / #then
      expect(await getAssetIndex("BTC")).toBe(0);
      expect(await getAssetIndex("ETH")).toBe(1);
      expect(await getAssetIndex("SOL")).toBe(2);
    });

    it("should throw error for unknown asset", async () => {
      // #given
      mockMeta.mockResolvedValue({
        universe: [{ name: "BTC", szDecimals: 4, maxLeverage: 50 }],
      });

      // #when / #then
      await expect(getAssetIndex("UNKNOWN")).rejects.toThrow(
        "Asset not found: UNKNOWN"
      );
    });
  });

  describe("getUserState", () => {
    it("should return user state with positions", async () => {
      // #given
      const mockState = {
        marginSummary: {
          accountValue: "10000.00",
          totalMarginUsed: "500.00",
          totalNtlPos: "2500.00",
        },
        assetPositions: [
          {
            position: {
              coin: "BTC",
              szi: "0.05",
              entryPx: "50000",
              positionValue: "2500",
              unrealizedPnl: "100",
              leverage: { type: "cross", value: 5 },
            },
          },
        ],
      };
      mockClearinghouseState.mockResolvedValue(mockState);

      // #when
      const state = await getUserState(testCredentials);

      // #then
      expect(state?.marginSummary.accountValue).toBe("10000.00");
      expect(state?.assetPositions).toHaveLength(1);
      expect(state?.assetPositions[0].position.coin).toBe("BTC");
    });

    it("should throw error when no credentials provided", async () => {
      // #when / #then
      await expect(getUserState()).rejects.toThrow("Wallet address is not set");
    });

    it("should use provided credentials", async () => {
      // #given
      mockClearinghouseState.mockResolvedValue({
        marginSummary: { accountValue: "5000" },
        assetPositions: [],
      });

      // #when
      await getUserState(testCredentials);

      // #then
      expect(mockClearinghouseState).toHaveBeenCalledWith({
        user: "0xtest123",
      });
    });
  });

  describe("getWalletBalance", () => {
    it("should return account value as balance", async () => {
      // #given
      mockClearinghouseState.mockResolvedValue({
        marginSummary: {
          accountValue: "15000.50",
          totalMarginUsed: "0",
          totalNtlPos: "0",
        },
        assetPositions: [],
      });

      // #when
      const balance = await getWalletBalance(testCredentials);

      // #then
      expect(balance).toBe(15000.5);
    });
  });

  describe("getPosition", () => {
    it("should return position for existing coin", async () => {
      // #given
      mockClearinghouseState.mockResolvedValue({
        marginSummary: { accountValue: "10000" },
        assetPositions: [
          {
            position: {
              coin: "BTC",
              szi: "0.1",
              entryPx: "50000",
              positionValue: "5000",
              unrealizedPnl: "250",
              leverage: { type: "cross", value: 5 },
            },
          },
          {
            position: {
              coin: "ETH",
              szi: "1.5",
              entryPx: "3000",
              positionValue: "4500",
              unrealizedPnl: "-100",
              leverage: { type: "cross", value: 3 },
            },
          },
        ],
      });

      // #when
      const btcPosition = await getPosition("BTC", testCredentials);
      const ethPosition = await getPosition("ETH", testCredentials);

      // #then
      expect(btcPosition?.coin).toBe("BTC");
      expect(btcPosition?.szi).toBe("0.1");
      expect(ethPosition?.coin).toBe("ETH");
      expect(ethPosition?.szi).toBe("1.5");
    });

    it("should return null for non-existent position", async () => {
      // #given
      mockClearinghouseState.mockResolvedValue({
        marginSummary: { accountValue: "10000" },
        assetPositions: [
          {
            position: {
              coin: "BTC",
              szi: "0.1",
              entryPx: "50000",
              positionValue: "5000",
              unrealizedPnl: "250",
              leverage: { type: "cross", value: 5 },
            },
          },
        ],
      });

      // #when
      const position = await getPosition("SOL", testCredentials);

      // #then
      expect(position).toBeNull();
    });
  });

  describe("openPosition", () => {
    it("should return error when wallet not configured", async () => {
      // #when
      const result = await openPosition({
        symbol: "BTC",
        isLong: true,
        leverage: 2,
        sizeUsd: 100,
      });

      // #then
      expect(result.success).toBe(false);
      expect(result.error).toBe("Wallet client not initialized");
    });

    it("should return error for invalid sizeUsd", async () => {
      // #when
      const resultZero = await openPosition({
        symbol: "BTC",
        isLong: true,
        leverage: 2,
        sizeUsd: 0,
        credentials: testCredentials,
      });

      // #then
      expect(resultZero.success).toBe(false);
      expect(resultZero.error).toContain("Invalid margin size");

      // #when
      const resultNegative = await openPosition({
        symbol: "BTC",
        isLong: true,
        leverage: 2,
        sizeUsd: -100,
        credentials: testCredentials,
      });

      // #then
      expect(resultNegative.success).toBe(false);
      expect(resultNegative.error).toContain("Invalid margin size");
    });

    it("should successfully open a long position", async () => {
      // #given
      mockAllMids.mockResolvedValue({ BTC: "50000" });
      mockMeta.mockResolvedValue({
        universe: [{ name: "BTC", szDecimals: 4, maxLeverage: 50 }],
      });
      mockUpdateLeverage.mockResolvedValue({});
      mockOrder.mockResolvedValue({
        response: {
          type: "order",
          data: {
            statuses: [{ filled: { oid: 12345 } }],
          },
        },
      });

      // #when
      const result = await openPosition({
        symbol: "BTC",
        isLong: true,
        leverage: 2,
        sizeUsd: 100,
        credentials: testCredentials,
      });

      // #then
      expect(result.success).toBe(true);
      expect(result.txId).toBe("12345");
    });

    it("should handle order error status", async () => {
      // #given
      mockAllMids.mockResolvedValue({ BTC: "50000" });
      mockMeta.mockResolvedValue({
        universe: [{ name: "BTC", szDecimals: 4, maxLeverage: 50 }],
      });
      mockUpdateLeverage.mockResolvedValue({});
      mockOrder.mockResolvedValue({
        response: {
          type: "order",
          data: {
            statuses: [{ error: "Insufficient margin" }],
          },
        },
      });

      // #when
      const result = await openPosition({
        symbol: "BTC",
        isLong: true,
        leverage: 2,
        sizeUsd: 100,
        credentials: testCredentials,
      });

      // #then
      expect(result.success).toBe(false);
      expect(result.error).toBe("Insufficient margin");
    });

    it("should handle resting order status", async () => {
      // #given
      mockAllMids.mockResolvedValue({ BTC: "50000" });
      mockMeta.mockResolvedValue({
        universe: [{ name: "BTC", szDecimals: 4, maxLeverage: 50 }],
      });
      mockUpdateLeverage.mockResolvedValue({});
      mockOrder.mockResolvedValue({
        response: {
          type: "order",
          data: {
            statuses: [{ resting: { oid: 67890 } }],
          },
        },
      });

      // #when
      const result = await openPosition({
        symbol: "BTC",
        isLong: true,
        leverage: 2,
        sizeUsd: 100,
        credentials: testCredentials,
      });

      // #then
      expect(result.success).toBe(true);
      expect(result.txId).toBe("67890");
    });
  });

  describe("closePosition", () => {
    it("should return error when wallet not configured", async () => {
      // #when
      const result = await closePosition("BTC");

      // #then
      expect(result.success).toBe(false);
      expect(result.error).toBe("Wallet client not initialized");
    });

    it("should return error when no position exists", async () => {
      // #given
      mockClearinghouseState.mockResolvedValue({
        marginSummary: { accountValue: "10000" },
        assetPositions: [],
      });

      // #when
      const result = await closePosition("BTC", testCredentials);

      // #then
      expect(result.success).toBe(false);
      expect(result.error).toBe("No position found");
    });

    it("should successfully close a long position", async () => {
      // #given
      mockClearinghouseState.mockResolvedValue({
        marginSummary: { accountValue: "10000" },
        assetPositions: [
          {
            position: {
              coin: "BTC",
              szi: "0.1",
              entryPx: "50000",
              positionValue: "5000",
              unrealizedPnl: "250",
              leverage: { type: "cross", value: 5 },
            },
          },
        ],
      });
      mockAllMids.mockResolvedValue({ BTC: "51000" });
      mockMeta.mockResolvedValue({
        universe: [{ name: "BTC", szDecimals: 4, maxLeverage: 50 }],
      });
      mockOrder.mockResolvedValue({
        response: {
          type: "order",
          data: {
            statuses: [{ filled: { oid: 99999 } }],
          },
        },
      });

      // #when
      const result = await closePosition("BTC", testCredentials);

      // #then
      expect(result.success).toBe(true);
      expect(result.txId).toBe("99999");
    });

    it("should successfully close a short position", async () => {
      // #given
      mockClearinghouseState.mockResolvedValue({
        marginSummary: { accountValue: "10000" },
        assetPositions: [
          {
            position: {
              coin: "ETH",
              szi: "-5.0",
              entryPx: "3000",
              positionValue: "15000",
              unrealizedPnl: "500",
              leverage: { type: "cross", value: 3 },
            },
          },
        ],
      });
      mockAllMids.mockResolvedValue({ ETH: "2900" });
      mockMeta.mockResolvedValue({
        universe: [{ name: "ETH", szDecimals: 3, maxLeverage: 50 }],
      });
      mockOrder.mockResolvedValue({
        response: {
          type: "order",
          data: {
            statuses: [{ filled: { oid: 88888 } }],
          },
        },
      });

      // #when
      const result = await closePosition("ETH", testCredentials);

      // #then
      expect(result.success).toBe(true);
    });
  });
});
