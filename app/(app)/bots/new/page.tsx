"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Bot, ArrowLeft } from "lucide-react";

export default function NewBotPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [privateKey, setPrivateKey] = useState("");
  const [maxLeverage, setMaxLeverage] = useState(5);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);

    try {
      const res = await fetch("/api/bots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, privateKey, maxLeverage }),
      });

      if (res.ok) {
        const bot = await res.json();
        router.push(`/bots/${bot.id}`);
      } else {
        const data = await res.json();
        setError(data.error || "Failed to create bot");
      }
    } catch {
      setError("Failed to create bot");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-black">
      <div className="sticky top-0 z-10 border-b border-border bg-black/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center px-6">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/")}
            className="gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <h1 className="ml-4 text-lg font-semibold">Create New Bot</h1>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-6 py-8">
        <Card className="border-border bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bot className="h-4 w-4" />
              New Trading Bot
            </CardTitle>
            <CardDescription>
              Add a new Hyperliquid trading bot. Your private key will be encrypted before storage.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Bot Name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="My Trading Bot"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="privateKey">Private Key</Label>
                <Input
                  id="privateKey"
                  type="password"
                  value={privateKey}
                  onChange={(e) => setPrivateKey(e.target.value)}
                  placeholder="0x..."
                  required
                  className="font-mono"
                />
                <p className="text-xs text-muted-foreground">
                  Your private key is encrypted with AES-256-GCM before storage. It is never stored in plaintext.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="maxLeverage">Max Leverage</Label>
                <Input
                  id="maxLeverage"
                  type="number"
                  step="0.5"
                  min="1"
                  value={maxLeverage}
                  onChange={(e) => setMaxLeverage(parseFloat(e.target.value))}
                />
                <p className="text-xs text-muted-foreground">
                  Cross margin max leverage set on Hyperliquid exchange
                </p>
              </div>

              {error && (
                <div className="rounded border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              )}

              <Button
                type="submit"
                disabled={creating || !name || !privateKey}
                className="w-full gap-2 bg-chrome text-black hover:bg-chrome/90"
              >
                {creating ? "Creating..." : "Create Bot"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
