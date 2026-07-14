import { describe, it, expect, vi } from "vitest";

vi.mock("../../hyperliquid", () => ({
  calculateSMA: (prices: number[]) => {
    if (prices.length === 0) return 0;
    const sum = prices.reduce((acc: number, price: number) => acc + price, 0);
    return sum / prices.length;
  },
}));

import { singleSmaStrategy } from "../single-sma";

describe("singleSmaStrategy", () => {
  it("should return LONG when previous day close is above SMA", () => {
    // #given — 49 prices averaging 50000, yesterday close is 52000, today's candle excluded
    const prices = [...Array(49).fill(50000), 52000, 99999];

    // #when
    const signal = singleSmaStrategy({ period: 50 }, prices);

    // #then
    expect(signal.type).toBe("LONG");
    expect(signal.movingAverageData).toHaveProperty("value");
  });

  it("should return SHORT when previous day close is below SMA", () => {
    // #given — 49 prices averaging 50000, yesterday close is 48000, today's candle excluded
    const prices = [...Array(49).fill(50000), 48000, 99999];

    // #when
    const signal = singleSmaStrategy({ period: 50 }, prices);

    // #then
    expect(signal.type).toBe("SHORT");
  });

  it("should exclude today's candle from SMA calculation", () => {
    // #given — all 49000 except last is 99999 (today's candle, should be excluded)
    const prices = [...Array(49).fill(49000), 99999];

    // #when
    const signal = singleSmaStrategy({ period: 50 }, prices);

    // #then
    expect(signal.type).toBe("SHORT");
    expect(signal.movingAverageData.value).toBe(49000);
  });
});
