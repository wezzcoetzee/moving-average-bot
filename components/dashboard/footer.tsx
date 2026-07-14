"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";

interface DashboardFooterProps {
  walletAddress?: string;
}

export function DashboardFooter({ walletAddress }: DashboardFooterProps) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const truncatedAddress = walletAddress
    ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
    : null;

  return (
    <footer className="mt-12 border-t border-border py-6 text-center text-sm text-muted-foreground">
      <p>
        UTC Time: <span className="font-mono">{format(currentTime, "yyyy-MM-dd HH:mm")}</span>
      </p>
      <p className="mt-1">
        Trading bot runs daily at UTC midnight •{" "}
        {truncatedAddress ? `Wallet: ${truncatedAddress}` : "Wallet not connected"}
      </p>
    </footer>
  );
}
