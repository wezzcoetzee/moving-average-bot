import {
  HttpTransport,
  InfoClient,
  ExchangeClient,
} from "@nktkas/hyperliquid";
import { formatPrice } from "@nktkas/hyperliquid/utils";
import { privateKeyToAccount } from "viem/accounts";
import { decrypt } from "./encryption";
import { warn, error as logError } from "./logger";
import { priceFetchTotal, hyperliquidApiErrorsTotal } from "./metrics";
import { timeoutSignal } from "./http";

// Types for Hyperliquid responses
export interface AssetPosition {
  coin: string;
  szi: string;
  entryPx: string;
  positionValue: string;
  unrealizedPnl: string;
  leverage: { type: string; value: number };
}

export interface UserState {
  marginSummary: {
    accountValue: string;
    totalMarginUsed: string;
    totalNtlPos: string;
  };
  assetPositions: { position: AssetPosition }[];
  crossMarginSummary?: {
    accountValue: string;
  };
}

export interface MarketMeta {
  universe: Array<{
    name: string;
    szDecimals: number;
    maxLeverage: number;
  }>;
}

export interface UserCredentials {
  walletAddress: string;
  privateKey: string;
  maxLeverage?: number | null;
}

function isUserState(data: unknown): data is UserState {
  if (!data || typeof data !== "object") return false;
  const state = data as Record<string, unknown>;

  if (!state.marginSummary || typeof state.marginSummary !== "object") return false;
  const margin = state.marginSummary as Record<string, unknown>;
  if (typeof margin.accountValue !== "string") return false;

  if (!Array.isArray(state.assetPositions)) return false;

  return true;
}

function isMarketMeta(data: unknown): data is MarketMeta {
  if (!data || typeof data !== "object") return false;
  const meta = data as Record<string, unknown>;

  if (!Array.isArray(meta.universe)) return false;
  if (meta.universe.length > 0) {
    const first = meta.universe[0] as Record<string, unknown>;
    if (typeof first.name !== "string" || typeof first.szDecimals !== "number") {
      return false;
    }
  }

  return true;
}

const isTestnet = process.env.HYPERLIQUID_TESTNET === "true";

let infoClientInstance: InfoClient | null = null;

function getInfoClient(): InfoClient {
  if (!infoClientInstance) {
    const transport = new HttpTransport({ isTestnet });
    infoClientInstance = new InfoClient({ transport });
  }
  return infoClientInstance;
}

function createExchangeClient(credentials?: UserCredentials): ExchangeClient | null {
  if (!credentials?.privateKey) {
    return null;
  }

  const privateKey = credentials.privateKey;

  try {
    const wallet = privateKeyToAccount(privateKey as `0x${string}`);
    const transport = new HttpTransport({ isTestnet });

    return new ExchangeClient({
      wallet,
      transport,
      isTestnet,
    });
  } catch {
    warn("Invalid private key format - running in read-only mode");
    return null;
  }
}

type OrderResult = { success: boolean; txId?: string; error?: string };

const SLIPPAGE_PERCENT = 0.005;

function parseOrderResponse(result: unknown): OrderResult {
  const response = (result as { response?: { type?: string; data?: { statuses?: unknown[] } } })?.response;

  if (response?.type === "order" && response.data?.statuses) {
    const status = response.data.statuses[0] as Record<string, unknown>;

    if ("filled" in status) {
      const filled = status.filled as { oid?: number };
      return { success: true, txId: filled?.oid?.toString() || "unknown" };
    }

    if ("resting" in status) {
      const resting = status.resting as { oid?: number };
      return { success: true, txId: resting?.oid?.toString() };
    }

    if ("error" in status) {
      return { success: false, error: status.error as string };
    }
  }

  return { success: true, txId: "order_placed" };
}

function calculateLimitPrice(
  currentPrice: number,
  isBuying: boolean,
  szDecimals: number
): string {
  const slippage = isBuying ? 1 + SLIPPAGE_PERCENT : 1 - SLIPPAGE_PERCENT;
  const limitPrice = currentPrice * slippage;
  return formatPrice(limitPrice, szDecimals, "perp");
}

export async function getCredentials(): Promise<UserCredentials> {
  const privateKey = process.env.HYPERLIQUID_PRIVATE_KEY;
  if (!privateKey) {
    throw new Error("HYPERLIQUID_PRIVATE_KEY environment variable is not set");
  }

  const account = privateKeyToAccount(privateKey as `0x${string}`);

  return {
    walletAddress: account.address,
    privateKey,
    maxLeverage: 5,
  };
}

export function getCredentialsFromBot(bot: {
  encryptedKey: string;
  maxLeverage: number;
}): UserCredentials {
  const privateKey = decrypt(bot.encryptedKey);
  const account = privateKeyToAccount(privateKey as `0x${string}`);

  return {
    walletAddress: account.address,
    privateKey,
    maxLeverage: bot.maxLeverage,
  };
}

export async function getCurrentPrice(symbol: string): Promise<number> {
  try {
    const mids = await getInfoClient().allMids(timeoutSignal(10_000));
    const price = mids[symbol];

    if (!price) {
      throw new Error(`Price not found for symbol: ${symbol}`);
    }

    const parsedPrice = parseFloat(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      throw new Error(`Invalid price for ${symbol}: ${JSON.stringify(price)}`);
    }

    priceFetchTotal.inc({ status: "success" });
    return parsedPrice;
  } catch (err) {
    priceFetchTotal.inc({ status: "failure" });
    throw err;
  }
}

interface RawCandle {
  t: number;
  o: string;
  h: string;
  l: string;
  c: string;
}

async function fetchDailyCandles(
  symbol: string,
  days: number
): Promise<RawCandle[]> {
  const endTime = Date.now();
  const startTime = endTime - days * 24 * 60 * 60 * 1000;

  return getInfoClient().candleSnapshot(
    { coin: symbol, interval: "1d", startTime, endTime },
    timeoutSignal(10_000)
  );
}

export async function getHistoricalPrices(
  symbol: string,
  days: number
): Promise<number[]> {
  const candles = await fetchDailyCandles(symbol, days);

  return candles.map((candle) => parseFloat(candle.c));
}

// Calculate simple moving average
export function calculateSMA(prices: number[]): number {
  if (prices.length === 0) return 0;
  const sum = prices.reduce((acc, price) => acc + price, 0);
  return sum / prices.length;
}

export interface CandleData {
  open: number;
  high: number;
  low: number;
  close: number;
  timestamp: number;
}

export async function getDailyCandles(
  symbol: string,
  days: number
): Promise<CandleData[]> {
  const candles = await fetchDailyCandles(symbol, days);

  return candles.map((candle) => ({
    open: parseFloat(candle.o),
    high: parseFloat(candle.h),
    low: parseFloat(candle.l),
    close: parseFloat(candle.c),
    timestamp: candle.t,
  }));
}

export function calculateATR(candles: CandleData[]): number {
  if (candles.length < 2) return 0;

  const trueRanges: number[] = [];

  for (let i = 1; i < candles.length; i++) {
    const current = candles[i];
    const previous = candles[i - 1];

    const highLow = current.high - current.low;
    const highPrevClose = Math.abs(current.high - previous.close);
    const lowPrevClose = Math.abs(current.low - previous.close);

    const trueRange = Math.max(highLow, highPrevClose, lowPrevClose);
    trueRanges.push(trueRange);
  }

  if (trueRanges.length === 0) return 0;
  return trueRanges.reduce((sum, tr) => sum + tr, 0) / trueRanges.length;
}

export function calculateATRStopPrice(
  extremePrice: number,
  atr: number,
  multiplier: number,
  isLong: boolean
): number {
  if (isLong) {
    return extremePrice - atr * multiplier;
  }
  return extremePrice + atr * multiplier;
}

// Get user's current positions and balance
export async function getUserState(credentials?: UserCredentials): Promise<UserState | null> {
  const infoClient = getInfoClient();
  if (!credentials?.walletAddress) {
    throw new Error("Wallet address is not set");
  }

  const state = await infoClient.clearinghouseState({
    user: credentials.walletAddress as `0x${string}`,
  });

  if (!isUserState(state)) {
    throw new Error("Invalid user state response from Hyperliquid");
  }

  return state;
}

// Get wallet balance
export async function getWalletBalance(credentials?: UserCredentials): Promise<number> {
  const state = await getUserState(credentials);
  if (!state) return 0;

  return parseFloat(state.marginSummary.accountValue);
}

// Get position for a specific coin
export async function getPosition(
  symbol: string,
  credentials?: UserCredentials
): Promise<AssetPosition | null> {
  const state = await getUserState(credentials);
  if (!state) return null;

  const position = state.assetPositions.find(
    (pos) => pos.position.coin === symbol
  );

  return position?.position || null;
}

// Get market metadata
export async function getMarketMeta(): Promise<MarketMeta> {
  const infoClient = getInfoClient();
  const meta = await infoClient.meta();

  if (!isMarketMeta(meta)) {
    throw new Error("Invalid market meta response from Hyperliquid");
  }

  return meta;
}

// Get asset index for a symbol
export async function getAssetIndex(symbol: string): Promise<number> {
  const meta = await getMarketMeta();
  const index = meta.universe.findIndex((asset) => asset.name === symbol);

  if (index === -1) {
    throw new Error(`Asset not found: ${symbol}`);
  }

  return index;
}

// Open a position
export async function openPosition(params: {
  symbol: string;
  isLong: boolean;
  leverage: number;
  sizeUsd: number;
  credentials?: UserCredentials;
}): Promise<{ success: boolean; txId?: string; error?: string }> {
  const exchangeClient = createExchangeClient(params.credentials);

  if (!exchangeClient) {
    return { success: false, error: "Wallet client not initialized" };
  }

  try {
    // Validate sizeUsd (this is the margin amount)
    if (!params.sizeUsd || params.sizeUsd <= 0 || !Number.isFinite(params.sizeUsd)) {
      return { success: false, error: `Invalid margin size: ${params.sizeUsd}` };
    }

    const currentPrice = await getCurrentPrice(params.symbol);
    const assetIndex = await getAssetIndex(params.symbol);
    const meta = await getMarketMeta();
    const asset = meta.universe[assetIndex];

    // Calculate position size: margin * configured leverage
    // e.g., 100 margin * 2.25x leverage = 225 USD position size
    const positionSizeUsd = params.sizeUsd * params.leverage;

    // Calculate size in coins
    const sizeInCoins = positionSizeUsd / currentPrice;
    const roundedSize =
      Math.floor(sizeInCoins * Math.pow(10, asset.szDecimals)) /
      Math.pow(10, asset.szDecimals);
    
    // Validate calculated size
    if (roundedSize <= 0 || !Number.isFinite(roundedSize)) {
      return { success: false, error: `Position size too small after rounding: ${roundedSize}` };
    }

    // Use configured max leverage on the exchange (cross margin)
    // The effective leverage is controlled by the position size relative to margin
    const maxLeverage = params.credentials?.maxLeverage ?? 5;
    await exchangeClient.updateLeverage({
      asset: assetIndex,
      isCross: true,
      leverage: maxLeverage,
    });

    const formattedPrice = calculateLimitPrice(currentPrice, params.isLong, asset.szDecimals);

    const result = await exchangeClient.order({
      orders: [
        {
          a: assetIndex,
          b: params.isLong,
          p: formattedPrice,
          s: roundedSize.toString(),
          r: false,
          t: { limit: { tif: "Ioc" } },
        },
      ],
      grouping: "na",
    });

    return parseOrderResponse(result);
  } catch (error) {
    logError("Error opening position", error instanceof Error ? error : undefined, { symbol: params.symbol });
    hyperliquidApiErrorsTotal.inc({ operation: "open_position" });
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

// Close a position
export async function closePosition(
  symbol: string,
  credentials?: UserCredentials
): Promise<{ success: boolean; txId?: string; error?: string }> {
  const exchangeClient = createExchangeClient(credentials);

  if (!exchangeClient) {
    return { success: false, error: "Wallet client not initialized" };
  }

  try {
    const position = await getPosition(symbol, credentials);
    if (!position) {
      return { success: false, error: "No position found" };
    }

    const currentPrice = await getCurrentPrice(symbol);
    const assetIndex = await getAssetIndex(symbol);
    const meta = await getMarketMeta();
    const asset = meta.universe[assetIndex];

    const positionSize = Math.abs(parseFloat(position.szi));
    const isLong = parseFloat(position.szi) > 0;
    const isBuying = !isLong;

    const formattedPrice = calculateLimitPrice(currentPrice, isBuying, asset.szDecimals);

    const result = await exchangeClient.order({
      orders: [
        {
          a: assetIndex,
          b: isBuying,
          p: formattedPrice,
          s: positionSize.toString(),
          r: true,
          t: { limit: { tif: "Ioc" } },
        },
      ],
      grouping: "na",
    });

    return parseOrderResponse(result);
  } catch (error) {
    logError("Error closing position", error instanceof Error ? error : undefined, { symbol });
    hyperliquidApiErrorsTotal.inc({ operation: "close_position" });
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

// Close a partial position (specified quantity)
export async function closePartialPosition(
  symbol: string,
  quantityToClose: number,
  credentials?: UserCredentials
): Promise<{ success: boolean; txId?: string; exitPrice?: number; error?: string }> {
  const exchangeClient = createExchangeClient(credentials);

  if (!exchangeClient) {
    return { success: false, error: "Wallet client not initialized" };
  }

  try {
    const position = await getPosition(symbol, credentials);
    if (!position) {
      return { success: false, error: "No position found" };
    }

    const currentPrice = await getCurrentPrice(symbol);
    const assetIndex = await getAssetIndex(symbol);
    const meta = await getMarketMeta();
    const asset = meta.universe[assetIndex];

    const isLong = parseFloat(position.szi) > 0;
    const isBuying = !isLong;

    const roundedSize =
      Math.floor(quantityToClose * Math.pow(10, asset.szDecimals)) /
      Math.pow(10, asset.szDecimals);

    if (roundedSize <= 0) {
      return { success: false, error: "Quantity too small after rounding" };
    }

    const formattedPrice = calculateLimitPrice(currentPrice, isBuying, asset.szDecimals);

    const result = await exchangeClient.order({
      orders: [
        {
          a: assetIndex,
          b: isBuying,
          p: formattedPrice,
          s: roundedSize.toString(),
          r: true,
          t: { limit: { tif: "Ioc" } },
        },
      ],
      grouping: "na",
    });

    const orderResult = parseOrderResponse(result);
    return {
      ...orderResult,
      exitPrice: currentPrice,
    };
  } catch (error) {
    logError("Error closing partial position", error instanceof Error ? error : undefined, { symbol });
    hyperliquidApiErrorsTotal.inc({ operation: "close_partial_position" });
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

// Get minimum order size for a symbol (in coins)
export async function getMinOrderSize(symbol: string): Promise<number> {
  const meta = await getMarketMeta();
  const asset = meta.universe.find((a) => a.name === symbol);
  if (!asset) {
    throw new Error(`Asset not found: ${symbol}`);
  }
  return Math.pow(10, -asset.szDecimals);
}

export function isWalletConfigured(credentials?: UserCredentials): boolean {
  return !!(credentials?.privateKey && credentials?.walletAddress);
}

export interface StopOrderResult {
  success: boolean;
  orderId?: string;
  error?: string;
}

export async function placeStopOrder(params: {
  symbol: string;
  triggerPrice: number;
  sizeInCoins: number;
  isLong: boolean;
  credentials?: UserCredentials;
}): Promise<StopOrderResult> {
  const exchangeClient = createExchangeClient(params.credentials);

  if (!exchangeClient) {
    return { success: false, error: "Wallet client not initialized" };
  }

  try {
    const assetIndex = await getAssetIndex(params.symbol);
    const meta = await getMarketMeta();
    const asset = meta.universe[assetIndex];

    const roundedSize =
      Math.floor(params.sizeInCoins * Math.pow(10, asset.szDecimals)) /
      Math.pow(10, asset.szDecimals);

    if (roundedSize <= 0) {
      return { success: false, error: "Size too small after rounding" };
    }

    const isBuying = !params.isLong;
    const formattedTriggerPrice = formatPrice(params.triggerPrice, asset.szDecimals, "perp");

    const result = await exchangeClient.order({
      orders: [
        {
          a: assetIndex,
          b: isBuying,
          p: formattedTriggerPrice,
          s: roundedSize.toString(),
          r: true,
          t: {
            trigger: {
              isMarket: true,
              triggerPx: formattedTriggerPrice,
              tpsl: params.isLong ? "sl" : "sl",
            },
          },
        },
      ],
      grouping: "na",
    });

    const response = (result as { response?: { type?: string; data?: { statuses?: unknown[] } } })?.response;

    if (response?.type === "order" && response.data?.statuses) {
      const status = response.data.statuses[0] as Record<string, unknown>;

      if ("resting" in status) {
        const resting = status.resting as { oid?: number };
        return { success: true, orderId: resting?.oid?.toString() };
      }

      if ("error" in status) {
        return { success: false, error: status.error as string };
      }
    }

    return { success: true, orderId: "stop_placed" };
  } catch (error) {
    logError("Error placing stop order", error instanceof Error ? error : undefined, { symbol: params.symbol });
    hyperliquidApiErrorsTotal.inc({ operation: "place_stop_order" });
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function cancelOrder(params: {
  symbol: string;
  orderId: string;
  credentials?: UserCredentials;
}): Promise<{ success: boolean; error?: string }> {
  const exchangeClient = createExchangeClient(params.credentials);

  if (!exchangeClient) {
    return { success: false, error: "Wallet client not initialized" };
  }

  try {
    const assetIndex = await getAssetIndex(params.symbol);

    await exchangeClient.cancel({
      cancels: [
        {
          a: assetIndex,
          o: parseInt(params.orderId, 10),
        },
      ],
    });

    return { success: true };
  } catch (error) {
    logError("Error cancelling order", error instanceof Error ? error : undefined, { symbol: params.symbol });
    hyperliquidApiErrorsTotal.inc({ operation: "cancel_order" });
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function getOpenOrders(
  credentials?: UserCredentials
): Promise<Array<{ oid: number; coin: string; limitPx: string }>> {
  const infoClient = getInfoClient();
  if (!credentials?.walletAddress) {
    return [];
  }

  try {
    const orders = await infoClient.openOrders({
      user: credentials.walletAddress as `0x${string}`,
    });

    return orders.map((order) => ({
      oid: order.oid,
      coin: order.coin,
      limitPx: order.limitPx,
    }));
  } catch (error) {
    logError("Error fetching open orders", error instanceof Error ? error : undefined);
    hyperliquidApiErrorsTotal.inc({ operation: "get_open_orders" });
    return [];
  }
}

export async function checkStopOrderFilled(
  orderId: string,
  symbol: string,
  credentials?: UserCredentials
): Promise<boolean> {
  const openOrders = await getOpenOrders(credentials);
  const orderExists = openOrders.some(
    (order) => order.oid.toString() === orderId && order.coin === symbol
  );
  return !orderExists;
}
