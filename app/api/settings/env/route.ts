import { NextResponse } from "next/server";

const SENSITIVE_PATTERNS = ["SECRET", "KEY", "TOKEN", "PASSWORD"];

function maskValue(key: string, value: string): string {
  const isSensitive = SENSITIVE_PATTERNS.some((p) => key.toUpperCase().includes(p));
  if (!isSensitive || value.length <= 4) return value;
  return "•".repeat(value.length - 4) + value.slice(-4);
}

export function GET(): NextResponse {
  const entries = Object.entries(process.env)
    .filter((entry): entry is [string, string] => entry[1] !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => ({ key, value: maskValue(key, value) }));

  return NextResponse.json(entries);
}
