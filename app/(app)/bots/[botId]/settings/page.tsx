"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Copy, Check, Power, RefreshCw, Wallet, Save, Trash2, ArrowLeft, MessageSquare, Send } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { formatDistanceToNow } from "date-fns";
import type { Bot } from "@/types";

export default function BotSettingsPage() {
  const { botId } = useParams<{ botId: string }>();
  const router = useRouter();
  const [bot, setBot] = useState<Bot | null>(null);
  const [name, setName] = useState("");
  const [maxLeverage, setMaxLeverage] = useState(5);
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState("");
  const [discordNotifyOnRun, setDiscordNotifyOnRun] = useState(true);
  const [savingDiscord, setSavingDiscord] = useState(false);
  const [testingDiscord, setTestingDiscord] = useState(false);
  const [discordTestResult, setDiscordTestResult] = useState<{ success: boolean; error?: string } | null>(null);

  useEffect(() => {
    fetch(`/api/bots/${botId}`)
      .then((res) => res.json())
      .then((data: Bot) => {
        setBot(data);
        setName(data.name);
        setMaxLeverage(data.maxLeverage);
        setDiscordWebhookUrl(data.discordWebhookUrl ?? "");
        setDiscordNotifyOnRun(data.discordNotifyOnRun);
      })
      .catch(() => {});
  }, [botId]);

  const handleToggle = async (enabled: boolean) => {
    const res = await fetch(`/api/bots/${botId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isEnabled: enabled }),
    });
    if (res.ok) setBot(await res.json());
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/bots/${botId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, maxLeverage }),
      });
      if (res.ok) setBot(await res.json());
    } finally {
      setSaving(false);
    }
  };

  const handleRun = async () => {
    setRunning(true);
    try {
      await fetch(`/api/bots/${botId}/run`, { method: "POST" });
      const res = await fetch(`/api/bots/${botId}`);
      if (res.ok) setBot(await res.json());
    } finally {
      setRunning(false);
    }
  };

  const handleDelete = async () => {
    await fetch(`/api/bots/${botId}`, { method: "DELETE" });
    router.push("/");
  };

  const handleCopy = async () => {
    if (!bot?.walletAddress) return;
    await navigator.clipboard.writeText(bot.walletAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveDiscord = async () => {
    setSavingDiscord(true);
    try {
      const res = await fetch(`/api/bots/${botId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discordWebhookUrl, discordNotifyOnRun }),
      });
      if (res.ok) setBot(await res.json());
    } finally {
      setSavingDiscord(false);
    }
  };

  const handleTestDiscord = async () => {
    setTestingDiscord(true);
    setDiscordTestResult(null);
    try {
      const res = await fetch(`/api/bots/${botId}/discord-test`, { method: "POST" });
      setDiscordTestResult(await res.json());
    } catch {
      setDiscordTestResult({ success: false, error: "Request failed" });
    } finally {
      setTestingDiscord(false);
    }
  };

  if (!bot) return null;

  const truncated = bot.walletAddress
    ? `${bot.walletAddress.slice(0, 6)}...${bot.walletAddress.slice(-4)}`
    : null;

  return (
    <div className="min-h-screen bg-black">
      <div className="sticky top-0 z-10 border-b border-border bg-black/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center px-6">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push(`/bots/${botId}`)}
            className="gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </Button>
          <h1 className="ml-4 text-lg font-semibold">{bot.name} Settings</h1>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-6 py-8 space-y-6">
        <Card className="border-border bg-card/50">
          <CardHeader>
            <CardTitle className="text-base">General</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Bot Name</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="leverage">Max Leverage</Label>
              <Input
                id="leverage"
                type="number"
                step="0.5"
                min="1"
                value={maxLeverage}
                onChange={(e) => setMaxLeverage(parseFloat(e.target.value))}
              />
            </div>
            <Button onClick={handleSave} disabled={saving} className="gap-2 bg-chrome text-black hover:bg-chrome/90">
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save"}
            </Button>
          </CardContent>
        </Card>

        {truncated && (
          <Card className="border-border bg-card/50">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between rounded-lg border border-border bg-background/50 p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-medium">
                    <Wallet className="h-4 w-4" />
                    Wallet Address
                  </div>
                  <div className="font-mono text-sm text-muted-foreground">{truncated}</div>
                </div>
                <Button variant="outline" size="sm" onClick={handleCopy} className="gap-2">
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="border-border bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Power className="h-4 w-4" />
              Trading Bot
            </CardTitle>
            <CardDescription>Control automated trading for this bot</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-border bg-background/50 p-4">
              <div className="space-y-1">
                <div className="font-medium">Bot Status</div>
                <div className="text-sm text-muted-foreground">
                  {bot.isEnabled
                    ? "Bot is active and will trade at UTC midnight"
                    : "Bot is paused and will not execute trades"}
                </div>
                {bot.lastRunAt && (
                  <div className="text-xs text-muted-foreground">
                    Last run {formatDistanceToNow(new Date(bot.lastRunAt), { addSuffix: true })}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className={`text-sm font-medium ${bot.isEnabled ? "text-chrome" : "text-muted-foreground"}`}>
                  {bot.isEnabled ? "Active" : "Paused"}
                </span>
                <Switch checked={bot.isEnabled} onCheckedChange={handleToggle} />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border bg-background/50 p-4">
              <div className="space-y-1">
                <div className="font-medium">Manual Run</div>
                <div className="text-sm text-muted-foreground">Execute the trading bot immediately</div>
              </div>
              <Button onClick={handleRun} disabled={running} className="gap-2 bg-chrome text-black hover:bg-chrome/90">
                <RefreshCw className={`h-4 w-4 ${running ? "animate-spin" : ""}`} />
                {running ? "Running..." : "Run Now"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquare className="h-4 w-4" />
              Discord Notifications
            </CardTitle>
            <CardDescription>Send trading notifications to a Discord channel via webhook</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-border bg-background/50 p-4">
              <div className="space-y-1">
                <div className="font-medium">Notify on Run</div>
                <div className="text-sm text-muted-foreground">Send Discord notifications when the bot runs</div>
              </div>
              <Switch checked={discordNotifyOnRun} onCheckedChange={setDiscordNotifyOnRun} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="discord-webhook">Webhook URL</Label>
              <Input
                id="discord-webhook"
                placeholder="https://discord.com/api/webhooks/..."
                value={discordWebhookUrl}
                onChange={(e) => setDiscordWebhookUrl(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSaveDiscord} disabled={savingDiscord} className="gap-2 bg-chrome text-black hover:bg-chrome/90">
                <Save className="h-4 w-4" />
                {savingDiscord ? "Saving..." : "Save"}
              </Button>
              <Button
                variant="outline"
                onClick={handleTestDiscord}
                disabled={testingDiscord || !discordWebhookUrl}
                className="gap-2"
              >
                <Send className="h-4 w-4" />
                {testingDiscord ? "Sending..." : "Test"}
              </Button>
            </div>
            {discordTestResult && (
              <div className={`text-sm ${discordTestResult.success ? "text-chrome" : "text-destructive"}`}>
                {discordTestResult.success ? "Test notification sent!" : discordTestResult.error}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-destructive/50 bg-card/50">
          <CardHeader>
            <CardTitle className="text-base text-destructive">Danger Zone</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between rounded-lg border border-destructive/30 bg-destructive/5 p-4">
              <div className="space-y-1">
                <div className="font-medium">Delete Bot</div>
                <div className="text-sm text-muted-foreground">
                  Permanently delete this bot and all its currencies
                </div>
              </div>
              <Button variant="destructive" onClick={() => setDeleteOpen(true)} className="gap-2">
                <Trash2 className="h-4 w-4" />
                Delete
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Bot"
        description={`Are you sure you want to delete "${bot.name}"? This will permanently delete the bot and all its currencies. Trade history will be preserved.`}
        confirmText="Delete Bot"
        onConfirm={handleDelete}
        variant="destructive"
      />
    </div>
  );
}
