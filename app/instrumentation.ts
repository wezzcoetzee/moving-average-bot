const ENV_KEYS = [
  "DATABASE_URL",
  "MNEMONIC",
  "CRON_EXPRESSION",
  "TEST_MODE",
  "LOCAL_TEST",
  "API_URL",
  "CRON_SECRET",
  "LOG_LEVEL",
  "ENABLE_LOGS",
] as const;

const SENSITIVE_KEYS = new Set(["DATABASE_URL", "CRON_SECRET"]);

function maskValue(key: string, value: string): string {
  if (SENSITIVE_KEYS.has(key)) {
    return value.length > 4 ? `${value.slice(0, 4)}****` : "****";
  }
  return value;
}

export function register(): void {
  const envStatus = ENV_KEYS.map((key) => {
    const value = process.env[key];
    if (!value) return `  ${key}: (not set)`;
    return `  ${key}: ${maskValue(key, value)}`;
  }).join("\n");

  console.log(`[startup] Environment variables:\n${envStatus}`);
}
