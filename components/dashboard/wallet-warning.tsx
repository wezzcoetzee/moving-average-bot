"use client";

import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Wallet, Settings } from "lucide-react";

export function WalletWarning() {
  const router = useRouter();

  return (
    <Card className="mb-6 border-yellow/50 bg-yellow/10">
      <CardContent className="flex items-center gap-3 p-4">
        <Wallet className="h-5 w-5 text-yellow" />
        <div className="flex-1">
          <p className="font-medium text-yellow">Wallet Not Configured</p>
          <p className="text-sm text-yellow/80">
            Configure your wallet address and private key in settings to start trading.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push("/settings")}
          className="border-yellow/50 text-yellow hover:bg-yellow/10"
        >
          <Settings className="mr-2 h-4 w-4" />
          Configure
        </Button>
      </CardContent>
    </Card>
  );
}
