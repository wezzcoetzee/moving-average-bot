import { prisma } from "./db";
import {
  getCurrentPrice,
  getHistoricalPrices,
  getPosition,
  getWalletBalance,
  openPosition,
  closePosition,
  isWalletConfigured,
  getCredentialsFromBot,
  getMarketMeta,
  type UserCredentials,
} from "./hyperliquid";
import { sendDiscordTradingNotification } from "./discord";
import {
  processATRTrailingStops,
  placeInitialATRStop,
  cancelATRStopForTrade,
} from "./atr-trailing-stop";
import { recordPositionSnapshots } from "./position-snapshots";
import { log, info, warn, error as logError, debug } from "./logger";
import { closeExistingPosition } from "./position-management";
import { resolveSignal, validateStrategyConfig, getRequiredPeriod, isSmaCrossoverConfig, type Strategy, type StrategyConfig } from "./strategies";
import {
  botRunTotal,
  botRunDuration,
  walletBalanceUsd,
  tradeOpenedTotal,
  orphanReconcileTotal,
} from "./metrics";
import type {
  PositionType,
  PriceDataMap,
  SignalCacheMap,
  TradeResult,
  BotRunResult,
} from "./trading-types";

export type { TradeResult, BotRunResult } from "./trading-types";
export { getTradingStats } from "./trading-stats";

let runAllEnabledBotsPromise: Promise<BotRunResult[]> | null = null;

async function fetchPriceDataForCurrencies(
  currencies: Array<{ symbol: string; strategyConfig: unknown }>
): Promise<PriceDataMap> {
  debug("Fetching price data", {
    currencies: currencies.map(c => c.symbol),
    count: currencies.length
  });

  const results = await Promise.all(
    currencies.map(async (currency) => {
      const period = getRequiredPeriod(currency.strategyConfig as StrategyConfig);
      const [currentPrice, historicalPrices] = await Promise.all([
        getCurrentPrice(currency.symbol),
        getHistoricalPrices(currency.symbol, period),
      ]);

      debug("Fetched raw price data", {
        symbol: currency.symbol,
        currentPrice,
        historicalDataPoints: historicalPrices.length,
        period
      });

      const previousDayClose = historicalPrices.length >= 2
        ? historicalPrices[historicalPrices.length - 2]
        : historicalPrices[historicalPrices.length - 1];

      return { symbol: currency.symbol, data: { currentPrice, previousDayClose, historicalPrices } };
    })
  );

  debug("Completed fetching all price data", {
    symbols: results.map(r => r.symbol)
  });

  return new Map(results.map((r) => [r.symbol, r.data]));
}

function buildSignalCache(
  currencies: Array<{ symbol: string; strategy: string; strategyConfig: unknown }>,
  priceData: PriceDataMap
): SignalCacheMap {
  const cache: SignalCacheMap = new Map();
  for (const currency of currencies) {
    const validation = validateStrategyConfig(currency.strategy as Strategy, currency.strategyConfig);
    if (!validation.valid) {
      cache.set(currency.symbol, { ok: false, error: validation.error ?? "Invalid strategy config" });
      continue;
    }
    const data = priceData.get(currency.symbol);
    if (!data || data.historicalPrices.length === 0) {
      cache.set(currency.symbol, { ok: false, error: "No price data" });
      continue;
    }
    try {
      const signal = resolveSignal(currency.strategy as Strategy, validation.config, data.historicalPrices);
      cache.set(currency.symbol, { ok: true, config: validation.config, signal });
    } catch (err) {
      cache.set(currency.symbol, { ok: false, error: err instanceof Error ? err.message : "Signal resolution failed" });
    }
  }
  return cache;
}

export async function runAllEnabledBots(): Promise<BotRunResult[]> {
  if (runAllEnabledBotsPromise !== null) {
    debug("Cron run already in progress, skipping overlapping execution");
    return runAllEnabledBotsPromise;
  }

  runAllEnabledBotsPromise = (async () => {
    try {
      const bots = await prisma.bot.findMany({
        where: { isEnabled: true },
      });

      if (bots.length === 0) {
        info("No enabled bots found");
        return [];
      }

      const results: BotRunResult[] = [];
      for (const bot of bots) {
        const result = await runTradingBot(bot.id);
        results.push(result);
      }
      return results;
    } finally {
      runAllEnabledBotsPromise = null;
    }
  })();

  return runAllEnabledBotsPromise;
}

export async function runTradingBot(botId: string): Promise<BotRunResult> {
  const startTime = Date.now();
  const results: TradeResult[] = [];
  const timestamp = new Date();

  const bot = await prisma.bot.findUnique({
    where: { id: botId },
  });

  if (!bot) {
    return {
      success: false,
      results: [{ success: false, message: "Bot not found", error: `No bot with id ${botId}` }],
      timestamp,
    };
  }

  const credentials = getCredentialsFromBot(bot);

  if (!isWalletConfigured(credentials)) {
    warn("Wallet not configured", { botId, botName: bot.name });
    botRunTotal.inc({ status: "failure", bot: bot.name });
    return {
      success: false,
      results: [{
        success: false,
        message: "Wallet not configured",
        error: "Failed to derive wallet from encrypted key",
      }],
      timestamp,
      botName: bot.name,
    };
  }

  if (!bot.isEnabled) {
    info("Bot is disabled, skipping run", { botId, botName: bot.name });
    return {
      success: false,
      results: [{
        success: false,
        message: "Bot is disabled",
        error: "Enable the bot in settings to run trades",
      }],
      timestamp,
      botName: bot.name,
    };
  }

  const currencies = await prisma.currency.findMany({
    where: { botId, isActive: true },
  });

  if (currencies.length === 0) {
    info("No active currencies to trade", { botId, botName: bot.name });
    return {
      success: true,
      results: [{ success: true, message: "No active currencies to trade" }],
      timestamp,
      botName: bot.name,
    };
  }

  const walletBalance = await getWalletBalance(credentials);
  walletBalanceUsd.set({ bot: bot.name }, walletBalance);

  await prisma.walletSnapshot.create({
    data: { botId, balance: walletBalance },
  });

  const priceData = await fetchPriceDataForCurrencies(currencies);
  const signalCache = buildSignalCache(currencies, priceData);

  await recordPositionSnapshots(currencies, walletBalance, credentials, priceData, signalCache);

  const { results: atrResults, triggeredStops } = await processATRTrailingStops(
    botId,
    credentials
  );

  const atrTriggeredCount = atrResults.filter(r => r.action === "triggered").length;
  if (atrTriggeredCount > 0) {
    info("ATR stops triggered", { count: atrTriggeredCount });
  }

  for (const atrResult of atrResults) {
    if (atrResult.action !== "none") {
      debug(`[ATR] ${atrResult.message}`);
    }
  }

  for (const currency of currencies) {
    const result = await processCurrency(currency, walletBalance, credentials, priceData, signalCache);
    results.push(result);
  }

  await prisma.bot.update({
    where: { id: bot.id },
    data: { lastRunAt: timestamp },
  });

  const durationSeconds = (Date.now() - startTime) / 1000;
  const tradeCount = results.filter(r => r.trade).length;
  const failureCount = results.filter(r => !r.success).length;

  log("Bot run complete", {
    botName: bot.name,
    durationSeconds,
    tradeCount,
    failureCount,
    currencies: currencies.length,
  });

  botRunTotal.inc({ status: "success", bot: bot.name });
  botRunDuration.observe(durationSeconds);

  const result: BotRunResult = {
    success: true,
    results,
    timestamp,
    walletBalance,
    botName: bot.name,
    atrTriggeredStops: triggeredStops.length > 0 ? triggeredStops : undefined,
  };

  if (bot.discordWebhookUrl && bot.discordNotifyOnRun) {
    try {
      await sendDiscordTradingNotification(bot.discordWebhookUrl, result, walletBalance, bot.id, bot.name);
    } catch (err) {
      logError("Failed to send Discord notification", err instanceof Error ? err : undefined);
      result.errors = result.errors || [];
      result.errors.push({
        message: "Discord notification failed",
        error: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }

  return result;
}

async function processCurrency(
  currency: {
    id: string;
    symbol: string;
    name: string;
    strategy: string;
    strategyConfig: unknown;
    longLeverage: number;
    shortLeverage: number;
    marginAllocation: number;
    atrTrailingEnabled: boolean;
    atrPeriod: number | null;
    atrMultiplier: number | null;
    atrClosePercent: number | null;
  },
  walletBalance: number,
  credentials: UserCredentials,
  priceData: PriceDataMap,
  signalCache: SignalCacheMap
): Promise<TradeResult> {
  try {
    const data = priceData.get(currency.symbol);
    if (!data) {
      return {
        success: false,
        message: `No price data for ${currency.symbol}`,
        error: "Price data not found in pre-fetched map",
      };
    }

    const { currentPrice, previousDayClose, historicalPrices } = data;

    const cached = signalCache.get(currency.symbol);
    if (!cached || !cached.ok) {
      return { success: false, message: `Invalid strategy config for ${currency.symbol}`, error: cached?.error ?? "No cached signal" };
    }
    const { config, signal } = cached;
    const period = getRequiredPeriod(config);

    if (historicalPrices.length < period) {
      return {
        success: false,
        message: `Not enough historical data for ${currency.symbol}`,
        error: `Need ${period} days of data, only have ${historicalPrices.length}`,
      };
    }
    const requiredType = signal.type;
    const shouldBeLong = requiredType === "LONG";

    log("Signal generated", {
      symbol: currency.symbol,
      strategy: currency.strategy,
      direction: requiredType,
      previousDayClose,
      movingAverageData: signal.movingAverageData,
    });

    const currentPosition = await getPosition(currency.symbol, credentials);

    const openTrade = await prisma.trade.findFirst({
      where: {
        currencyId: currency.id,
        status: "OPEN",
      },
    });

    const currentPositionType: PositionType | null = currentPosition
      ? parseFloat(currentPosition.szi) > 0
        ? "LONG"
        : parseFloat(currentPosition.szi) < 0
          ? "SHORT"
          : null
      : null;

    if (currentPositionType === requiredType) {
      debug("Already in correct position", { symbol: currency.symbol, direction: requiredType });
      return {
        success: true,
        message: `${currency.symbol}: Already in ${requiredType} position, no action needed`,
      };
    }

    if (!currentPositionType) {
      const MAX_MA_DEVIATION = 0.05;
      let shouldSkip = false;
      let deviationInfo = "";
      if (isSmaCrossoverConfig(config)) {
        const { fast, slow } = signal.movingAverageData as { fast: number; slow: number };
        const deviation = Math.abs(fast - slow) / slow;
        if (deviation > MAX_MA_DEVIATION) {
          shouldSkip = true;
          deviationInfo = `Fast/Slow SMA divergence is ${(deviation * 100).toFixed(2)}%`;
        }
      } else {
        const maValue = (signal.movingAverageData as { value: number }).value;
        const deviation = Math.abs(currentPrice - maValue) / maValue;
        if (deviation > MAX_MA_DEVIATION) {
          shouldSkip = true;
          deviationInfo = `Price is ${(deviation * 100).toFixed(2)}% from MA`;
        }
      }
      if (shouldSkip) {
        info("Too far from signal threshold to open initial position", { symbol: currency.symbol, deviationInfo, maxDeviationPercent: (MAX_MA_DEVIATION * 100).toFixed(2) });
        return { success: true, message: `${currency.symbol}: ${deviationInfo} (max ${(MAX_MA_DEVIATION * 100).toFixed(2)}%), skipping initial entry` };
      }
    }

    if (currentPositionType && currentPositionType !== requiredType) {
      log("Direction change detected", { symbol: currency.symbol, from: currentPositionType, to: requiredType });
      if (openTrade?.id) {
        await cancelATRStopForTrade(currency.symbol, openTrade.id, credentials);
      }

      const closeResult = await closeExistingPosition(
        currency.symbol,
        openTrade,
        currentPosition!,
        walletBalance,
        credentials
      );

      if (!closeResult.success) {
        return closeResult;
      }
    }

    const leverage = shouldBeLong
      ? currency.longLeverage
      : currency.shortLeverage;

    const marginAllocation = currency.marginAllocation ?? 0;

    debug("Margin allocation check", {
      symbol: currency.symbol,
      marginAllocationFromDB: currency.marginAllocation,
      using: marginAllocation,
      walletBalance
    });

    if (marginAllocation <= 0) {
      return {
        success: false,
        message: `${currency.symbol}: No margin allocation configured`,
        error: `Set a margin allocation greater than 0 for this currency (current value: ${currency.marginAllocation})`,
      };
    }

    const positionSizeUsd = Math.min(marginAllocation, walletBalance);
    debug("Position size calculated", { symbol: currency.symbol, positionSizeUsd });

    const openResult = await openPosition({
      symbol: currency.symbol,
      isLong: shouldBeLong,
      leverage,
      sizeUsd: positionSizeUsd,
      credentials,
    });

    if (!openResult.success) {
      return {
        success: false,
        message: `Failed to open ${requiredType} position for ${currency.symbol}`,
        error: openResult.error,
      };
    }

    const meta = await getMarketMeta();
    const asset = meta.universe.find((a) => a.name === currency.symbol);
    const quantity = positionSizeUsd / currentPrice;
    const roundedQuantity = asset
      ? Math.floor(quantity * Math.pow(10, asset.szDecimals)) /
        Math.pow(10, asset.szDecimals)
      : quantity;

    log("Position opened", {
      symbol: currency.symbol,
      direction: requiredType,
      entryPrice: currentPrice,
      leverage,
      sizeUsd: positionSizeUsd,
    });
    tradeOpenedTotal.inc({ symbol: currency.symbol, direction: requiredType.toLowerCase() });

    let trade: Awaited<ReturnType<typeof prisma.trade.create>>;
    try {
      trade = await prisma.trade.create({
        data: {
          currencyId: currency.id,
          type: requiredType,
          status: "OPEN",
          entryPrice: currentPrice,
          movingAverageData: signal.movingAverageData,
          leverage,
          walletBalance,
          quantity: roundedQuantity,
          remainingQuantity: roundedQuantity,
          hyperliquidTxId: openResult.txId,
          extremePrice: currentPrice,
        },
      });
    } catch (dbErr) {
      logError("CRITICAL: orphaned position detected, attempting compensating close", dbErr as Error, {
        symbol: currency.symbol,
        txId: openResult.txId,
      });
      orphanReconcileTotal.inc({ symbol: currency.symbol });
      await closePosition(currency.symbol, credentials).catch((closeErr: Error) =>
        logError("Orphan reconcile failed — manual intervention required", closeErr, {
          symbol: currency.symbol,
          txId: openResult.txId,
        })
      );
      return {
        success: false,
        message: `CRITICAL: orphaned position for ${currency.symbol} — compensating close attempted`,
        error: (dbErr as Error).message,
      };
    }

    if (currency.atrTrailingEnabled && currency.atrPeriod && currency.atrMultiplier && currency.atrClosePercent) {
      const atrResult = await placeInitialATRStop(
        {
          id: currency.id,
          symbol: currency.symbol,
          atrTrailingEnabled: currency.atrTrailingEnabled,
          atrPeriod: currency.atrPeriod,
          atrMultiplier: currency.atrMultiplier,
          atrClosePercent: currency.atrClosePercent,
        },
        {
          id: trade.id,
          type: requiredType,
          entryPrice: currentPrice,
          quantity: roundedQuantity,
          remainingQuantity: roundedQuantity,
          extremePrice: currentPrice,
          atrStopPrice: null,
          atrStopOrderId: null,
          atrStopTriggered: false,
        },
        credentials
      );

      if (atrResult.success) {
        debug(`[ATR] ${atrResult.message}`, { symbol: currency.symbol });
      } else {
        logError(`[ATR] Failed to place initial stop`, new Error(atrResult.error || "Unknown error"), { symbol: currency.symbol });
      }
    }

    return {
      success: true,
      message: `${currency.symbol}: Opened ${requiredType} position at $${currentPrice.toFixed(2)}`,
      trade: {
        id: trade.id,
        symbol: currency.symbol,
        type: requiredType,
        entryPrice: currentPrice,
        leverage,
      },
    };
  } catch (error) {
    logError("Error processing currency", error instanceof Error ? error : new Error(String(error)), { symbol: currency.symbol });
    return {
      success: false,
      message: `Error processing ${currency.symbol}`,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
