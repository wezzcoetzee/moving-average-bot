import { describe, it, expect, vi } from "vitest";

vi.mock("../../hyperliquid", () => ({
  calculateSMA: (prices: number[]) => {
    if (prices.length === 0) return 0;
    const sum = prices.reduce((acc: number, price: number) => acc + price, 0);
    return sum / prices.length;
  },
}));

import { smaCrossoverStrategy } from "../sma-crossover";

describe("smaCrossoverStrategy", () => {
  it("should return LONG when fast SMA is above slow SMA", () => {
    // #given — slow period prices are lower, fast period prices are higher
    const prices = [
      ...Array(150).fill(48000),
      ...Array(50).fill(52000),
      99999, // today's candle — excluded
    ];

    // #when
    const signal = smaCrossoverStrategy(
      { fastPeriod: 50, slowPeriod: 200 },
      prices
    );

    // #then
    expect(signal.type).toBe("LONG");
    expect(signal.movingAverageData).toHaveProperty("fast");
    expect(signal.movingAverageData).toHaveProperty("slow");
    expect(signal.movingAverageData.fast).toBeGreaterThan(
      signal.movingAverageData.slow
    );
  });

  it("should return SHORT when fast SMA is below slow SMA", () => {
    // #given — slow period prices are higher, fast period prices are lower
    const prices = [
      ...Array(150).fill(52000),
      ...Array(50).fill(48000),
      99999, // today's candle
    ];

    // #when
    const signal = smaCrossoverStrategy(
      { fastPeriod: 50, slowPeriod: 200 },
      prices
    );

    // #then
    expect(signal.type).toBe("SHORT");
    expect(signal.movingAverageData.fast).toBeLessThan(
      signal.movingAverageData.slow
    );
  });

  it("should exclude today's candle from both SMA calculations", () => {
    // #given — all same price except today's candle
    const prices = [...Array(200).fill(50000), 99999];

    // #when
    const signal = smaCrossoverStrategy(
      { fastPeriod: 50, slowPeriod: 200 },
      prices
    );

    // #then
    expect(signal.movingAverageData.fast).toBe(50000);
    expect(signal.movingAverageData.slow).toBe(50000);
  });

  it("should use correct slices for fast and slow periods", () => {
    // #given — 200 prices at 40000, then 50 at 60000, then today
    const prices = [
      ...Array(150).fill(40000),
      ...Array(50).fill(60000),
      99999,
    ];

    // #when
    const signal = smaCrossoverStrategy(
      { fastPeriod: 50, slowPeriod: 200 },
      prices
    );

    // #then
    expect(signal.movingAverageData.fast).toBe(60000);
    expect(signal.movingAverageData.slow).toBe(45000);
  });
});
