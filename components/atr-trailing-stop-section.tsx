"use client";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronDown, ShieldAlert } from "lucide-react";

const ATR_PERIODS = [
  { value: "10", label: "10 days" },
  { value: "14", label: "14 days" },
  { value: "20", label: "20 days" },
];

const ATR_MULTIPLIERS = [
  { value: "2", label: "2.0x" },
  { value: "2.5", label: "2.5x" },
  { value: "3", label: "3.0x" },
  { value: "3.5", label: "3.5x" },
  { value: "4", label: "4.0x" },
];

const CLOSE_PERCENTS = [
  { value: "0.1", label: "10%" },
  { value: "0.25", label: "25%" },
  { value: "0.5", label: "50%" },
  { value: "1", label: "100%" },
];

interface AtrTrailingStopSectionProps {
  atrExpanded: boolean;
  setAtrExpanded: (expanded: boolean) => void;
  atrTrailingEnabled: boolean;
  setAtrTrailingEnabled: (enabled: boolean) => void;
  atrPeriod: string;
  setAtrPeriod: (period: string) => void;
  atrMultiplier: string;
  setAtrMultiplier: (multiplier: string) => void;
  atrClosePercent: string;
  setAtrClosePercent: (percent: string) => void;
}

export function AtrTrailingStopSection({
  atrExpanded,
  setAtrExpanded,
  atrTrailingEnabled,
  setAtrTrailingEnabled,
  atrPeriod,
  setAtrPeriod,
  atrMultiplier,
  setAtrMultiplier,
  atrClosePercent,
  setAtrClosePercent,
}: AtrTrailingStopSectionProps) {
  return (
    <div className="border border-border bg-secondary/30 mt-2">
      <button
        type="button"
        onClick={() => setAtrExpanded(!atrExpanded)}
        className="w-full flex items-center justify-between p-3 hover:bg-secondary/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-yellow" />
          <span className="text-sm font-medium tracking-wide uppercase">
            Trailing Stop Loss
          </span>
          {atrTrailingEnabled && (
            <span className="text-[10px] px-1.5 py-0.5 bg-green/20 text-green border border-green/30 uppercase tracking-wider">
              Active
            </span>
          )}
        </div>
        <ChevronDown
          className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
            atrExpanded ? "rotate-180" : ""
          }`}
        />
      </button>

      <div
        className={`overflow-hidden transition-all duration-200 ${
          atrExpanded ? "max-h-[400px] opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <div className="p-3 pt-0 space-y-4 border-t border-border/50">
          <div className="flex items-center justify-between py-2">
            <div className="space-y-0.5">
              <Label htmlFor="atr-enabled" className="text-sm">
                Enable ATR Trailing Stop
              </Label>
              <p className="text-xs text-muted-foreground">
                Automatically trail stop loss based on volatility
              </p>
            </div>
            <Switch
              id="atr-enabled"
              checked={atrTrailingEnabled}
              onCheckedChange={setAtrTrailingEnabled}
            />
          </div>

          <div
            className={`space-y-3 transition-opacity duration-150 ${
              atrTrailingEnabled ? "opacity-100" : "opacity-40 pointer-events-none"
            }`}
          >
            <div className="grid gap-2">
              <Label htmlFor="atr-period" className="text-xs text-muted-foreground">
                ATR Period
              </Label>
              <Select value={atrPeriod} onValueChange={setAtrPeriod}>
                <SelectTrigger id="atr-period" className="w-full">
                  <SelectValue placeholder="Select period" />
                </SelectTrigger>
                <SelectContent>
                  {ATR_PERIODS.map((period) => (
                    <SelectItem key={period.value} value={period.value}>
                      {period.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="atr-multiplier" className="text-xs text-muted-foreground">
                Multiplier
              </Label>
              <Select value={atrMultiplier} onValueChange={setAtrMultiplier}>
                <SelectTrigger id="atr-multiplier" className="w-full">
                  <SelectValue placeholder="Select multiplier" />
                </SelectTrigger>
                <SelectContent>
                  {ATR_MULTIPLIERS.map((mult) => (
                    <SelectItem key={mult.value} value={mult.value}>
                      {mult.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="atr-close" className="text-xs text-muted-foreground">
                Close Percent
              </Label>
              <Select value={atrClosePercent} onValueChange={setAtrClosePercent}>
                <SelectTrigger id="atr-close" className="w-full">
                  <SelectValue placeholder="Select percentage" />
                </SelectTrigger>
                <SelectContent>
                  {CLOSE_PERCENTS.map((pct) => (
                    <SelectItem key={pct.value} value={pct.value}>
                      {pct.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="text-[10px] text-muted-foreground bg-muted/50 p-2 border-l-2 border-yellow/50">
              Stop = Extreme Price {"\u00B1"} (ATR {"\u00D7"} Multiplier)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
