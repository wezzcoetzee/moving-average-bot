"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AtrTrailingStopSection } from "@/components/atr-trailing-stop-section";
import {
  MovingAverageInput,
  StrategySelect,
  FastSlowSmaInputs,
} from "@/components/currency-form-fields";

interface Currency {
  id: string;
  symbol: string;
  name: string;
  strategy: string;
  strategyConfig: Record<string, number>;
  longLeverage: number;
  shortLeverage: number;
  marginAllocation: number;
  isActive: boolean;
  atrTrailingEnabled?: boolean;
  atrPeriod?: number | null;
  atrMultiplier?: number | null;
  atrClosePercent?: number | null;
}

interface EditCurrencyDialogProps {
  currency: Currency | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (
    id: string,
    data: {
      name: string;
      strategy: string;
      strategyConfig: Record<string, number>;
      longLeverage: number;
      shortLeverage: number;
      marginAllocation: number;
      atrTrailingEnabled: boolean;
      atrPeriod: number | null;
      atrMultiplier: number | null;
      atrClosePercent: number | null;
    }
  ) => void;
}

export function EditCurrencyDialog({
  currency,
  open,
  onOpenChange,
  onSave,
}: EditCurrencyDialogProps) {
  const [name, setName] = useState("");
  const [strategy, setStrategy] = useState("SINGLE_SMA");
  const [movingAverage, setMovingAverage] = useState("200");
  const [fastPeriod, setFastPeriod] = useState("");
  const [slowPeriod, setSlowPeriod] = useState("");
  const [longLeverage, setLongLeverage] = useState("1");
  const [shortLeverage, setShortLeverage] = useState("1");
  const [marginAllocation, setMarginAllocation] = useState("100");
  const [loading, setLoading] = useState(false);

  const [atrExpanded, setAtrExpanded] = useState(false);
  const [atrTrailingEnabled, setAtrTrailingEnabled] = useState(false);
  const [atrPeriod, setAtrPeriod] = useState<string>("14");
  const [atrMultiplier, setAtrMultiplier] = useState<string>("2.5");
  const [atrClosePercent, setAtrClosePercent] = useState<string>("0.5");

  const [syncedCurrency, setSyncedCurrency] = useState<Currency | null>(null);
  if (currency !== syncedCurrency) {
    setSyncedCurrency(currency);
    if (currency) {
      setName(currency.name);
      setStrategy(currency.strategy);
      if (currency.strategy === "SMA_CROSSOVER") {
        setFastPeriod(currency.strategyConfig.fastPeriod?.toString() ?? "");
        setSlowPeriod(currency.strategyConfig.slowPeriod?.toString() ?? "");
      } else {
        setMovingAverage(currency.strategyConfig.period?.toString() ?? "200");
      }
      setLongLeverage(currency.longLeverage.toString());
      setShortLeverage(currency.shortLeverage.toString());
      setMarginAllocation(currency.marginAllocation.toString());

      setAtrTrailingEnabled(currency.atrTrailingEnabled ?? false);
      setAtrPeriod(currency.atrPeriod?.toString() ?? "14");
      setAtrMultiplier(currency.atrMultiplier?.toString() ?? "2.5");
      setAtrClosePercent(currency.atrClosePercent?.toString() ?? "0.5");
      setAtrExpanded(currency.atrTrailingEnabled ?? false);
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currency) return;

    setLoading(true);

    try {
      const strategyConfig: Record<string, number> =
        strategy === "SMA_CROSSOVER"
          ? { fastPeriod: parseInt(fastPeriod), slowPeriod: parseInt(slowPeriod) }
          : { period: parseInt(movingAverage) };

      await onSave(currency.id, {
        name,
        strategy,
        strategyConfig,
        longLeverage: parseFloat(longLeverage),
        shortLeverage: parseFloat(shortLeverage),
        marginAllocation: parseFloat(marginAllocation),
        atrTrailingEnabled,
        atrPeriod: atrTrailingEnabled ? parseInt(atrPeriod) : null,
        atrMultiplier: atrTrailingEnabled ? parseFloat(atrMultiplier) : null,
        atrClosePercent: atrTrailingEnabled ? parseFloat(atrClosePercent) : null,
      });

      onOpenChange(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Currency</DialogTitle>
          <DialogDescription>
            Update the settings for {currency?.symbol ?? "this currency"}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-symbol">Symbol</Label>
              <Input
                id="edit-symbol"
                value={currency?.symbol ?? ""}
                disabled
                className="bg-muted"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-name">Name</Label>
              <Input
                id="edit-name"
                placeholder="Bitcoin"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <StrategySelect value={strategy} onChange={setStrategy} />
            {strategy === "SINGLE_SMA" ? (
              <MovingAverageInput value={movingAverage} onChange={setMovingAverage} />
            ) : (
              <FastSlowSmaInputs
                fastPeriod={fastPeriod}
                slowPeriod={slowPeriod}
                onFastPeriodChange={setFastPeriod}
                onSlowPeriodChange={setSlowPeriod}
              />
            )}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-longLev">Long Leverage</Label>
                <Input
                  id="edit-longLev"
                  type="number"
                  min="0.25"
                  max="100"
                  step="0.01"
                  placeholder="1"
                  value={longLeverage}
                  onChange={(e) => setLongLeverage(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-shortLev">Short Leverage</Label>
                <Input
                  id="edit-shortLev"
                  type="number"
                  min="0.25"
                  max="100"
                  step="0.01"
                  placeholder="1"
                  value={shortLeverage}
                  onChange={(e) => setShortLeverage(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-margin">Margin Allocation (USD)</Label>
              <Input
                id="edit-margin"
                type="number"
                min="1"
                step="1"
                placeholder="100"
                value={marginAllocation}
                onChange={(e) => setMarginAllocation(e.target.value)}
                required
              />
            </div>

            <AtrTrailingStopSection
              atrExpanded={atrExpanded}
              setAtrExpanded={setAtrExpanded}
              atrTrailingEnabled={atrTrailingEnabled}
              setAtrTrailingEnabled={setAtrTrailingEnabled}
              atrPeriod={atrPeriod}
              setAtrPeriod={setAtrPeriod}
              atrMultiplier={atrMultiplier}
              setAtrMultiplier={setAtrMultiplier}
              atrClosePercent={atrClosePercent}
              setAtrClosePercent={setAtrClosePercent}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
