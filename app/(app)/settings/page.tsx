"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Play, Loader2, CheckCircle2, XCircle } from "lucide-react";

function RunAllBotsCard() {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleRunAll = async () => {
    setRunning(true);
    setResult(null);
    try {
      const res = await fetch("/api/bots/run-all", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setResult({ success: true, message: `Completed ${data.results.length} bot(s)` });
      } else {
        setResult({ success: false, message: data.error ?? "Unknown error" });
      }
    } catch {
      setResult({ success: false, message: "Failed to reach server" });
    } finally {
      setRunning(false);
    }
  };

  return (
    <Card className="border-chrome/20 bg-card/50">
      <CardHeader>
        <CardTitle className="font-display tracking-wider">Run All Bots</CardTitle>
        <CardDescription>
          Manually trigger all enabled bots to execute their trading strategies.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button onClick={handleRunAll} disabled={running} className="gap-2">
          {running ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          {running ? "Running..." : "Run All Bots"}
        </Button>
        {result && (
          <div className={`flex items-center gap-2 text-sm ${result.success ? "text-green-500" : "text-red-500"}`}>
            {result.success ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
            {result.message}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function SettingsPage() {
  return (
    <>
      <RunAllBotsCard />
    </>
  );
}
