/**
 * Local cron job for running the trading bot at UTC midnight.
 *
 * This script can be run as a standalone process that will execute
 * the trading bot at midnight UTC every day.
 *
 * Usage:
 *   bun run scripts/cron.ts
 *
 * For production, consider using:
 * - Vercel Cron Jobs (if deployed on Vercel)
 * - Railway scheduled jobs
 * - A dedicated cron service
 * - PM2 with cron
 */

import cron from "node-cron";
import { config } from "dotenv";

// Load environment variables
config();

const API_URL = process.env.API_URL || "http://localhost:3002";
const CRON_SECRET = process.env.CRON_SECRET;
const CRON_ALERT_WEBHOOK_URL = process.env.CRON_ALERT_WEBHOOK_URL;

function isValidWebhookUrl(url: string | undefined): url is string {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

async function sendCronAlert(status: string | number, message: string): Promise<void> {
  const webhookUrl = CRON_ALERT_WEBHOOK_URL;
  if (!isValidWebhookUrl(webhookUrl)) {
    console.warn(`[${new Date().toISOString()}] CRON_ALERT_WEBHOOK_URL not configured or invalid`);
    return;
  }

  try {
    const timestamp = new Date().toISOString().replace("T", " ").slice(0, 19);
    const alertMessage = `**⚠️ Cron Job Alert**\n\`${timestamp} UTC\`\n\nStatus: \`${status}\`\n\nDetails:\n${message.slice(0, 1000)}`;

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        embeds: [{ description: alertMessage }],
      }),
    });

    if (!response.ok) {
      console.error(
        `[${new Date().toISOString()}] Failed to send cron alert: HTTP ${response.status}`
      );
    }
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Error sending cron alert:`, error);
  }
}

async function runBot() {
  console.log(`[${new Date().toISOString()}] Running trading bot...`);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (CRON_SECRET) {
      headers["Authorization"] = `Bearer ${CRON_SECRET}`;
    }

    const response = await fetch(`${API_URL}/api/cron`, {
      method: "GET",
      headers,
    });

    const text = await response.text();

    if (!response.ok) {
      console.error(
        `[${new Date().toISOString()}] Cron call failed: HTTP ${response.status}`,
        { body: text.slice(0, 500) }
      );
      await sendCronAlert(response.status, text);
      return;
    }

    let result;
    try {
      result = JSON.parse(text);
    } catch {
      console.error(
        `[${new Date().toISOString()}] Cron call returned non-JSON response`,
        { body: text.slice(0, 500) }
      );
      await sendCronAlert("non-json", text);
      return;
    }

    console.log(`[${new Date().toISOString()}] Bot run completed:`, result);
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : JSON.stringify(error);
    console.error(`[${new Date().toISOString()}] Error running bot:`, error);
    await sendCronAlert("error", errorMessage);
  }
}

// Schedule cron job for midnight UTC every day
// Cron format: minute hour day month dayOfWeek
const cronExpression = process.env.CRON_EXPRESSION || "0 0 * * *";
cron.schedule(
  cronExpression,
  () => {
    runBot();
  },
  {
    timezone: "UTC",
  }
);

if (process.env.TEST_MODE === "true") {
  console.log("Running bot in test mode...");
  runBot();
}

console.log(`[${new Date().toISOString()}] Cron job scheduled for UTC midnight`);
console.log(`API URL: ${API_URL}`);
console.log("CRON_SECRET:", CRON_SECRET);
console.log("CRON_EXPRESSION:", cronExpression);
console.log("TEST_MODE:", process.env.TEST_MODE);
console.log("Press Ctrl+C to stop\n");

// Keep the process running
process.on("SIGINT", () => {
  console.log("\nStopping cron job...");
  process.exit(0);
});

