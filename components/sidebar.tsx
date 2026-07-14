"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, Plus, Settings, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Bot as BotType } from "@/types";

interface SidebarProps {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function Sidebar({ mobileOpen, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const [bots, setBots] = useState<BotType[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const [fetchError, setFetchError] = useState(false);
  const prevPathRef = useRef(pathname);

  const fetchBots = useCallback(() => {
    fetch("/api/bots")
      .then((res) => res.json())
      .then((data) => {
        setBots(data);
        setFetchError(false);
      })
      .catch(() => setFetchError(true));
  }, []);

  useEffect(() => {
    fetchBots();
  }, [fetchBots]);

  useEffect(() => {
    const wasOnNew = prevPathRef.current === "/bots/new";
    prevPathRef.current = pathname;
    if (wasOnNew && pathname !== "/bots/new") {
      fetchBots();
    }
  }, [pathname, fetchBots]);

  const initialPathRef = useRef(true);
  useEffect(() => {
    if (initialPathRef.current) {
      initialPathRef.current = false;
      return;
    }
    if (mobileOpen) onMobileClose?.();
  }, [pathname]);

  const activeBotId = pathname.match(/\/bots\/([^/]+)/)?.[1];

  const sidebarContent = (
    <>
      <div className="flex items-center justify-between p-4 border-b border-border">
        {(!collapsed || mobileOpen) && (
          <span className="text-sm font-display tracking-wider text-chrome">BOTS</span>
        )}
        {mobileOpen ? (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={onMobileClose}
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto p-2 space-y-1" aria-label="Bot navigation">
        {fetchError && (
          <div className="px-3 py-2 text-xs text-red">Failed to load bots</div>
        )}
        {bots.map((bot) => {
          const isActive = activeBotId === bot.id;
          const showLabel = mobileOpen || !collapsed;
          return (
            <Link
              key={bot.id}
              href={`/bots/${bot.id}`}
              className={`flex items-center gap-3 px-3 py-2 text-sm rounded transition-colors ${
                isActive
                  ? "bg-chrome/10 text-chrome border border-chrome/30"
                  : "text-muted-foreground hover:bg-chrome/5 hover:text-foreground border border-transparent"
              }`}
              title={bot.name}
            >
              <Bot className="h-4 w-4 shrink-0" />
              {showLabel && (
                <div className="flex-1 min-w-0">
                  <div className="truncate font-medium">{bot.name}</div>
                  <div className="flex items-center gap-1.5">
                    <div
                      className={`h-1.5 w-1.5 status-dot ${
                        bot.isEnabled ? "bg-green" : "bg-muted-foreground"
                      }`}
                    />
                    <span className="text-[10px] text-muted-foreground">
                      {bot.isEnabled ? "Active" : "Paused"}
                    </span>
                  </div>
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-2 space-y-1 border-t border-border">
        <Link
          href="/bots/new"
          className={`flex items-center gap-3 px-3 py-2 text-sm rounded transition-colors text-muted-foreground hover:bg-chrome/5 hover:text-foreground ${
            pathname === "/bots/new" ? "bg-chrome/10 text-chrome" : ""
          }`}
          title="Add Bot"
        >
          <Plus className="h-4 w-4 shrink-0" />
          {(mobileOpen || !collapsed) && <span>Add Bot</span>}
        </Link>

        <Link
          href="/settings"
          className={`flex items-center gap-3 px-3 py-2 text-sm rounded transition-colors text-muted-foreground hover:bg-chrome/5 hover:text-foreground ${
            pathname.startsWith("/settings") ? "bg-chrome/10 text-chrome" : ""
          }`}
          title="Settings"
        >
          <Settings className="h-4 w-4 shrink-0" />
          {(mobileOpen || !collapsed) && <span>Settings</span>}
        </Link>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`sticky top-0 h-screen border-r border-border bg-black/50 hidden md:flex flex-col transition-all ${
          collapsed ? "w-16" : "w-60"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/60 md:hidden"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-60 border-r border-border bg-black flex flex-col md:hidden">
            {sidebarContent}
          </aside>
        </>
      )}
    </>
  );
}
