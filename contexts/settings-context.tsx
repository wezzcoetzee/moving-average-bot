"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import type { GlobalSettings } from "@/types";

interface SettingsContextType {
  globalSettings: GlobalSettings | null;
  loading: boolean;
  success: string | null;
  error: string | null;
  showSuccess: (message: string) => void;
  showError: (message: string) => void;
  refreshGlobalSettings: () => Promise<void>;
  setGlobalSettings: (settings: GlobalSettings) => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [globalSettings, setGlobalSettings] = useState<GlobalSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      try {
        const res = await fetch("/api/settings");

        if (!isMounted) return;

        if (res.ok) {
          const settings = await res.json();
          if (!isMounted) return;
          setGlobalSettings(settings);
        }
      } catch {
        if (!isMounted) return;
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, []);

  const showSuccess = (message: string) => {
    setSuccess(message);
    setTimeout(() => setSuccess(null), 3000);
  };

  const showError = (message: string) => {
    setError(message);
    setTimeout(() => setError(null), 3000);
  };

  const refreshGlobalSettings = async () => {
    try {
      const res = await fetch("/api/settings");
      if (res.ok) {
        setGlobalSettings(await res.json());
      }
    } catch (err) {
      console.error("Error refreshing global settings:", err);
    }
  };

  return (
    <SettingsContext.Provider
      value={{
        globalSettings,
        loading,
        success,
        error,
        showSuccess,
        showError,
        refreshGlobalSettings,
        setGlobalSettings,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
}
