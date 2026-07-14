"use client";

import { useState } from "react";
import { Sidebar } from "@/components/sidebar";
import { MobileMenuContext } from "@/contexts/mobile-menu-context";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <MobileMenuContext.Provider value={{ open: () => setMobileOpen(true) }}>
      <div className="flex min-h-screen bg-black">
        <Sidebar mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </MobileMenuContext.Provider>
  );
}
