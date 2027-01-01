import { db } from "./db";
import type { BotRunResult } from "./trading-types";
import { error as logError } from "./logger";
import { timeoutSignal } from "./http";

const ALLOWED_DISCORD_HOSTS = new Set(["discord.com", "discordapp.com", "canary.discord.com"]);

export function validateDiscordWebhookUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:") throw new Error("Webhook must be https");
  if (!ALLOWED_DISCORD_HOSTS.has(url.hostname)) throw new Error("Host not allowed");
  if (!url.pathname.startsWith("/api/webhooks/")) throw new Error("Path not allowed");
  return url;
}

export interface PartialCloseNotificationData {
  symbol: string;
  percentage: number;
  quantityClosed: number;
  exitPrice: number;
  profitUsd: number | null;
  profitPercent: number | null;
  remainingQuantity: number;
  forcedFullClose: boolean;
}

async function sendDiscordWebhook(webhookUrl: string, message: string): Promise<boolean> {
  try {
    validateDiscordWebhookUrl(webhookUrl);

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        embeds: [{ description: message.slice(0, 4096) }],
      }),
      signal: timeoutSignal(10_000),
    });

    if (!res.ok) {
      logError("Discord webhook error", new Error(`Status ${res.status}`));
      return false;
    }
    return true;
  } catch (err) {
    logError("Discord send error", err instanceof Error ? err : undefined);
    return false;
  }
}

function formatPnl(value: number): string {
  const emoji = value >= 0 ? "🟢" : "🔴";
  const sign = value >= 0 ? "+" : "";
  return `${emoji} ${sign}$${value.toFixed(2)}`;
}

interface PositionSummary {
  symbol: string;
  positionType: "LONG" | "SHORT" | null;
  unrealizedPnlUsd: number;
  unrealizedPnlPct: number;
  cumulativePnlUsd: number;
  currentPrice: number;
  entryPrice: number | null;
}

function buildDiscordMessage(
  botResult: BotRunResult,
  walletBalance: number,
  positions: PositionSummary[],
  botName?: string
): string {
  const timestamp = botResult.timestamp.toISOString().replace("T", " ").slice(0, 19);
  const statusEmoji = botResult.success ? "✅" : "❌";

  const totalUnrealizedPnl = positions.reduce((sum, p) => sum + p.unrealizedPnlUsd, 0);
  const totalCumulativePnl = positions.reduce((sum, p) => sum + p.cumulativePnlUsd, 0);

  const header = botName ? `🤖 ${botName} Report` : "🤖 Trading Bot Report";
  let msg = `**${header}**\n\`${timestamp} UTC\`\n\n`;
  msg += `**Status:** ${statusEmoji} ${botResult.success ? "Success" : "Failed"}\n\n`;

  msg += `**💰 Wallet Summary**\n`;
  msg += `Balance: **$${walletBalance.toFixed(2)}**\n`;
  msg += `Unrealized P/L: ${formatPnl(totalUnrealizedPnl)}\n`;
  msg += `Total P/L: ${formatPnl(totalCumulativePnl)}\n\n`;

  if (positions.length > 0) {
    msg += `**📊 Positions**\n`;
    for (const p of positions) {
      const icon = p.positionType === "LONG" ? "📈" : p.positionType === "SHORT" ? "📉" : "⏸";
      const pctSign = p.unrealizedPnlPct >= 0 ? "+" : "";

      msg += `\n**${p.symbol}** ${icon} ${p.positionType || "FLAT"}\n`;
      msg += `  Price: $${p.currentPrice.toFixed(2)}`;
      if (p.entryPrice) msg += ` (Entry: $${p.entryPrice.toFixed(2)})`;
      msg += `\n  Unrealized: ${formatPnl(p.unrealizedPnlUsd)} (${pctSign}${p.unrealizedPnlPct.toFixed(2)}%)\n`;
      msg += `  Cumulative: ${formatPnl(p.cumulativePnlUsd)}\n`;
    }
    msg += "\n";
  }

  const actions = botResult.results.filter(
    (r) => r.trade || r.message.includes("Opened") || r.message.includes("Closed") || r.message.includes("Already in")
  );
  if (actions.length > 0) {
    msg += `**📝 Actions**\n`;
    for (const a of actions) {
      msg += `${a.success ? "✅" : "❌"} ${a.message}\n`;
    }
    msg += "\n";
  }

  if (botResult.atrTriggeredStops && botResult.atrTriggeredStops.length > 0) {
    msg += `**🛡️ ATR Stop Triggers**\n`;
    for (const stop of botResult.atrTriggeredStops) {
      const pnlEmoji = stop.profitUsd >= 0 ? "🟢" : "🔴";
      const pnlSign = stop.profitUsd >= 0 ? "+" : "";
      msg += `\n**${stop.symbol}**\n`;
      msg += `  Trigger Price: $${stop.triggerPrice.toFixed(2)}\n`;
      msg += `  Closed: ${stop.closedPercent.toFixed(0)}%\n`;
      msg += `  P/L: ${pnlEmoji} ${pnlSign}$${stop.profitUsd.toFixed(2)}\n`;
      if (stop.remainingSize > 0) {
        msg += `  Remaining: ${stop.remainingSize.toFixed(6)} coins\n`;
      } else {
        msg += `  _Position fully closed_\n`;
      }
    }
    msg += "\n";
  }

  const errors = botResult.results.filter((r) => !r.success && r.error);
  if (errors.length > 0) {
    msg += `**⚠️ Errors**\n`;
    for (const e of errors) {
      msg += `• ${e.message}: ${e.error}\n`;
    }
  }

  return msg;
}

export async function sendDiscordTradingNotification(
  webhookUrl: string,
  botResult: BotRunResult,
  walletBalance: number,
  botId: string,
  botName?: string
): Promise<boolean> {
  try {
    const snapshots = await db.orm.public.PositionSnapshot
      .where((ps) => ps.currency.some({ botId }))
      .orderBy([(ps) => ps.currencyId.asc(), (ps) => ps.timestamp.desc()])
      .distinctOn("currencyId")
      .include("currency", (c) => c.select("symbol"))
      .all();

    const positions: PositionSummary[] = snapshots
      .filter((s): s is typeof s & { currency: NonNullable<typeof s.currency> } => s.currency !== null)
      .map((s) => ({
        symbol: s.currency.symbol,
        positionType: s.positionType as "LONG" | "SHORT" | null,
        unrealizedPnlUsd: s.unrealizedPnlUsd,
        unrealizedPnlPct: s.unrealizedPnlPct,
        cumulativePnlUsd: s.cumulativePnlUsd,
        currentPrice: s.currentPrice,
        entryPrice: s.entryPrice,
      }));

    return sendDiscordWebhook(webhookUrl, buildDiscordMessage(botResult, walletBalance, positions, botName));
  } catch (err) {
    logError("Discord notification error", err instanceof Error ? err : undefined);
    return false;
  }
}

export async function sendDiscordPartialCloseNotification(
  webhookUrl: string,
  data: PartialCloseNotificationData,
  botName?: string
): Promise<boolean> {
  try {
    const timestamp = new Date().toISOString().replace("T", " ").slice(0, 19);
    const pnlEmoji = (data.profitUsd ?? 0) >= 0 ? "🟢" : "🔴";
    const pnlSign = (data.profitUsd ?? 0) >= 0 ? "+" : "";

    const header = botName ? `💰 ${botName} — Partial Close` : "💰 Partial Close";
    let msg = `**${header}${data.forcedFullClose ? " (Forced Full)" : ""}**\n`;
    msg += `\`${timestamp} UTC\`\n\n`;
    msg += `**${data.symbol}**\n`;
    msg += `Closed: **${data.percentage}%** (${data.quantityClosed.toFixed(6)} coins)\n`;
    msg += `Exit Price: **$${data.exitPrice.toFixed(2)}**\n`;

    if (data.profitUsd !== null && data.profitPercent !== null) {
      msg += `P/L: ${pnlEmoji} ${pnlSign}$${data.profitUsd.toFixed(2)} (${pnlSign}${data.profitPercent.toFixed(2)}%)\n`;
    }

    if (data.remainingQuantity > 0) {
      msg += `\nRemaining: **${data.remainingQuantity.toFixed(6)}** coins`;
    } else {
      msg += `\n**Position fully closed**`;
    }

    return sendDiscordWebhook(webhookUrl, msg);
  } catch (err) {
    logError("Discord partial close notification error", err instanceof Error ? err : undefined);
    return false;
  }
}

export async function sendDiscordTestNotification(
  webhookUrl: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const msg = `**🧪 Test Notification**\n\nYour Discord notifications are working!\n\n\`${new Date().toISOString()}\``;
    const success = await sendDiscordWebhook(webhookUrl, msg);

    return success
      ? { success: true }
      : { success: false, error: "Failed to send. Check your webhook URL." };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Unknown error" };
  }
}
