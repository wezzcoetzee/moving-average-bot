"use client";

import type { PriceDigitsProps } from "./types";

export function PriceDigits({ price, prevPrice, flash }: PriceDigitsProps) {
  const currentStr = price.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const prevStr = prevPrice?.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <span className="inline-flex overflow-hidden">
      {currentStr.split("").map((char, i) => {
        const prevChar = prevStr?.[i];
        const hasChanged = flash && prevChar && prevChar !== char;

        return (
          <span
            key={i}
            className={`inline-block ${hasChanged
              ? flash === "up"
                ? "animate-roll-up"
                : "animate-roll-down"
              : ""
            }`}
          >
            {char}
          </span>
        );
      })}
    </span>
  );
}
