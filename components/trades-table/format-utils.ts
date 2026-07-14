export function formatPrice(price: number): string {
  return `$${price.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPnl(value: number | null, prefix = ""): string {
  if (value === null) return "-";
  const sign = value >= 0 ? "+" : "";
  return `${sign}${prefix}${Math.abs(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
