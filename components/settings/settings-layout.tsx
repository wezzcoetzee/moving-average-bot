"use client";

import { ReactNode } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusMessage } from "./status-message";
import { useSettings } from "@/contexts/settings-context";
import { useMobileMenu } from "@/contexts/mobile-menu-context";
import { SettingsSkeleton } from "@/components/skeletons";

export function SettingsLayoutComponent({ children }: { children: ReactNode }) {
  const { loading, success, error } = useSettings();
  const mobileMenu = useMobileMenu();

  if (loading) {
    return <SettingsSkeleton />;
  }

  return (
    <div className="min-h-screen bg-black">
      <div className="sticky top-0 z-10 border-b border-border bg-black/95 backdrop-blur supports-[backdrop-filter]:bg-black/80">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-6">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden h-9 w-9"
            onClick={mobileMenu.open}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <h1 className="text-lg font-semibold">Global Settings</h1>
        </div>
      </div>

      <main className="mx-auto max-w-3xl px-6 py-8">
        <div className="space-y-6">
          {success && <StatusMessage type="success" message={success} />}
          {error && <StatusMessage type="error" message={error} />}
          {children}
        </div>
      </main>
    </div>
  );
}
