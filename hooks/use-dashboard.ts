"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useVisibilityPolling } from "./use-visibility-polling";
import type {
  Bot,
  Currency,
  CurrencyFormData,
  CurrencyEditData,
  Trade,
  TradeStats,
  WalletInfo,
  WalletSnapshot,
  PositionSnapshot,
  PositionSummary,
} from "@/types";

interface DashboardState {
  currencies: Currency[];
  bot: Bot | null;
  trades: Trade[];
  stats: TradeStats | null;
  wallet: WalletInfo | null;
  walletHistory: WalletSnapshot[];
  positionHistory: PositionSnapshot[];
  positionSummary: PositionSummary | null;
  loading: boolean;
}

type ClosePercentage = 10 | 25 | 50 | 100;

interface ClosePositionResult {
  success: boolean;
  message: string;
  forcedFullClose?: boolean;
}

interface DashboardActions {
  addCurrency: (currency: CurrencyFormData) => Promise<void>;
  toggleCurrency: (id: string, isActive: boolean) => Promise<void>;
  editCurrency: (id: string, data: CurrencyEditData) => Promise<void>;
  deleteCurrency: (id: string) => Promise<void>;
  closePosition: (symbol: string, percentage?: ClosePercentage) => Promise<ClosePositionResult>;
  closeAllPositions: () => Promise<void>;
  refreshData: () => Promise<void>;
}

export function useDashboard(botId: string): DashboardState & DashboardActions {
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [bot, setBot] = useState<Bot | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [stats, setStats] = useState<TradeStats | null>(null);
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [walletHistory, setWalletHistory] = useState<WalletSnapshot[]>([]);
  const [positionHistory, setPositionHistory] = useState<PositionSnapshot[]>([]);
  const [positionSummary, setPositionSummary] = useState<PositionSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const base = `/api/bots/${botId}`;

  const fetchData = useCallback(async (signal?: AbortSignal) => {
    try {
      const [
        currenciesRes,
        botRes,
        tradesRes,
        statsRes,
        walletRes,
        historyRes,
        positionHistoryRes,
        positionSummaryRes,
      ] = await Promise.all([
        fetch(`${base}/currencies`, { signal }),
        fetch(`${base}`, { signal }),
        fetch(`${base}/trades?limit=20`, { signal }),
        fetch(`${base}/trades/stats`, { signal }),
        fetch(`${base}/wallet`, { signal }),
        fetch(`${base}/wallet/history?days=30`, { signal }),
        fetch(`${base}/positions/history?days=90`, { signal }),
        fetch(`${base}/positions/summary`, { signal }),
      ]);

      if (signal?.aborted) return;

      if (currenciesRes.ok) setCurrencies(await currenciesRes.json());
      if (botRes.ok) setBot(await botRes.json());
      if (tradesRes.ok) setTrades(await tradesRes.json());
      if (statsRes.ok) setStats(await statsRes.json());
      if (walletRes.ok) setWallet(await walletRes.json());
      if (historyRes.ok) setWalletHistory(await historyRes.json());
      if (positionHistoryRes.ok) setPositionHistory(await positionHistoryRes.json());
      if (positionSummaryRes.ok) setPositionSummary(await positionSummaryRes.json());
    } catch (error) {
      if ((error as Error).name === 'AbortError') return;
      console.error("Error fetching data:", error);
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [base]);

  const abortControllerRef = useRef<AbortController | null>(null);

  const pollData = useCallback(() => {
    if (abortControllerRef.current && !abortControllerRef.current.signal.aborted) {
      fetchData(abortControllerRef.current.signal);
    }
  }, [fetchData]);

  useVisibilityPolling({
    onPoll: pollData,
    intervalMs: 60000,
    enabled: !loading,
  });

  useEffect(() => {
    abortControllerRef.current = new AbortController();

    fetchData(abortControllerRef.current.signal);

    return () => {
      abortControllerRef.current?.abort();
    };
  }, [fetchData]);

  const addCurrency = useCallback(async (currency: CurrencyFormData) => {
    try {
      const res = await fetch(`${base}/currencies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(currency),
      });
      if (res.ok) {
        await fetchData();
      }
    } catch (error) {
      console.error("Error adding currency:", error);
    }
  }, [base, fetchData]);

  const toggleCurrency = useCallback(async (id: string, isActive: boolean) => {
    try {
      const res = await fetch(`${base}/currencies/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      });
      if (res.ok) {
        setCurrencies((prev) =>
          prev.map((c) => (c.id === id ? { ...c, isActive } : c))
        );
      }
    } catch (error) {
      console.error("Error toggling currency:", error);
    }
  }, [base]);

  const editCurrency = useCallback(async (id: string, data: CurrencyEditData) => {
    try {
      const res = await fetch(`${base}/currencies/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        const updated = await res.json();
        setCurrencies((prev) =>
          prev.map((c) => (c.id === id ? { ...c, ...updated } : c))
        );
      }
    } catch (error) {
      console.error("Error editing currency:", error);
    }
  }, [base]);

  const deleteCurrency = useCallback(async (id: string) => {
    try {
      const res = await fetch(`${base}/currencies/${id}`, { method: "DELETE" });
      if (res.ok) {
        setCurrencies((prev) => prev.filter((c) => c.id !== id));
      }
    } catch (error) {
      console.error("Error deleting currency:", error);
    }
  }, [base]);

  const closePosition = useCallback(async (symbol: string, percentage: ClosePercentage = 100): Promise<ClosePositionResult> => {
    try {
      const res = await fetch(`${base}/positions/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol, percentage }),
      });
      const data = await res.json();
      if (res.ok) {
        await fetchData();
        return {
          success: true,
          message: data.message || `Closed ${percentage}% of position`,
          forcedFullClose: data.forcedFullClose,
        };
      }
      return {
        success: false,
        message: data.error || "Failed to close position",
      };
    } catch (error) {
      console.error("Error closing position:", error);
      return {
        success: false,
        message: "Failed to close position",
      };
    }
  }, [base, fetchData]);

  const closeAllPositions = useCallback(async () => {
    try {
      const res = await fetch(`${base}/positions/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        await fetchData();
      }
    } catch (error) {
      console.error("Error closing all positions:", error);
    }
  }, [base, fetchData]);

  return {
    currencies,
    bot,
    trades,
    stats,
    wallet,
    walletHistory,
    positionHistory,
    positionSummary,
    loading,
    addCurrency,
    toggleCurrency,
    editCurrency,
    deleteCurrency,
    closePosition,
    closeAllPositions,
    refreshData: fetchData,
  };
}
