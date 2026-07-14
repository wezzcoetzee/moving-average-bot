"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Bot as BotIcon, Clock, Menu, Settings } from "lucide-react";
import { useCountdownToMidnightUTC } from "@/hooks";
import { useMobileMenu } from "@/contexts/mobile-menu-context";
import type { Bot } from "@/types";

interface DashboardHeaderProps {
  bot: Bot | null;
}

export function DashboardHeader({ bot }: DashboardHeaderProps) {
  const router = useRouter();
  const countdown = useCountdownToMidnightUTC();
  const mobileMenu = useMobileMenu();

  return (
    <header className="sticky top-0 z-50 border-b border-border terminal-header backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden h-10 w-10"
            onClick={mobileMenu.open}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <div className="flex h-12 w-12 items-center justify-center bg-chrome/10 border border-chrome/30 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-chrome/20 to-transparent" />
            <BotIcon className="h-6 w-6 text-chrome relative z-10 flicker" />
          </div>
          <div>
            <h1 className="text-xl font-display tracking-wider">{bot?.name ?? "MA Trading Bot"}</h1>
            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">
              Hyperliquid Perpetuals
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="hidden items-center gap-3 md:flex bg-black/40 px-4 py-2 border border-chrome/20">
            <Clock className="h-4 w-4 text-chrome" />
            <div className="text-xs font-mono">
              <span className="text-muted-foreground uppercase tracking-wider">Next </span>
              <span className="text-chrome font-bold metric-value">
                {countdown.formatted}
              </span>
            </div>
          </div>

          <div
            className={`flex items-center gap-2 px-3 py-1.5 border ${
              bot?.isEnabled
                ? "border-green/50 bg-green/5"
                : "border-chrome-dark bg-transparent"
            }`}
            role="status"
            aria-live="polite"
          >
            <div
              aria-hidden="true"
              className={`status-dot ${
                bot?.isEnabled ? "bg-green flicker" : "bg-muted-foreground"
              }`}
            />
            <span
              className={`text-xs font-display ${
                bot?.isEnabled ? "text-green" : "text-muted-foreground"
              }`}
            >
              {bot?.isEnabled ? "Active" : "Paused"}
            </span>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push(bot ? `/bots/${bot.id}/settings` : "/settings")}
            title="Settings"
            aria-label="Settings"
          >
            <Settings className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </header>
  );
}
