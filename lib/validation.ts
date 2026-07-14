export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export interface ParseBoundedNumberOptions {
  min: number;
  max: number;
  field: string;
}

export function parseBoundedNumber(
  raw: unknown,
  opts: ParseBoundedNumberOptions
): number {
  const n = typeof raw === "number" ? raw : parseFloat(String(raw));

  if (!Number.isFinite(n) || n < opts.min || n > opts.max) {
    throw new ValidationError(
      `${opts.field} must be between ${opts.min} and ${opts.max}, got ${raw}`
    );
  }

  return n;
}
