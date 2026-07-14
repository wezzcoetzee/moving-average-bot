"use client";

import { useState, useEffect } from "react";
import { WebSocketTransport, SubscriptionClient } from "@nktkas/hyperliquid";

export interface HyperliquidPrices {
  [symbol: string]: number;
}

interface UseHyperliquidPricesReturn {
  prices: HyperliquidPrices;
  isConnected: boolean;
  error: Error | null;
}

const isTestnet = process.env.NEXT_PUBLIC_HYPERLIQUID_TESTNET === "true";

export function useHyperliquidPrices(): UseHyperliquidPricesReturn {
  const [prices, setPrices] = useState<HyperliquidPrices>({});
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let disposed = false;
    const transport = new WebSocketTransport({ isTestnet });
    const client = new SubscriptionClient({ transport });

    client
      .allMids((data) => {
        if (disposed) return;

        const newPrices: HyperliquidPrices = {};
        for (const [symbol, price] of Object.entries(data.mids)) {
          newPrices[symbol] = Number(price);
        }
        setPrices(newPrices);
      })
      .then(() => {
        if (disposed) return;
        setIsConnected(true);
        setError(null);
      })
      .catch((err) => {
        if (disposed) return;
        setIsConnected(false);
        setError(err instanceof Error ? err : new Error("Failed to subscribe to prices"));
      });

    return () => {
      disposed = true;
      transport.close();
    };
  }, []);

  return { prices, isConnected, error };
}
