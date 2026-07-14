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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Plus } from "lucide-react";
import {
  SymbolInput,
  NameInput,
  MovingAverageInput,
  LeverageInputs,
  MarginAllocationInput,
  StrategySelect,
  FastSlowSmaInputs,
} from "@/components/currency-form-fields";
import { AtrTrailingStopSection } from "@/components/atr-trailing-stop-section";

interface AddCurrencyDialogProps {
  onAdd: (currency: {
    symbol: string;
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
  }) => void;
}

export function AddCurrencyDialog({ onAdd }: AddCurrencyDialogProps) {
  const [open, setOpen] = useState(false);
  const [symbol, setSymbol] = useState("");
  const [name, setName] = useState("");
  const [strategy, setStrategy] = useState("SINGLE_SMA");
  const [movingAverage, setMovingAverage] = useState("200");
  const [fastPeriod, setFastPeriod] = useState("");
  const [slowPeriod, setSlowPeriod] = useState("");
  const [longLeverage, setLongLeverage] = useState("1");
  const [shortLeverage, setShortLeverage] = useState("1");
  const [marginAllocation, setMarginAllocation] = useState("100");
  const [atrExpanded, setAtrExpanded] = useState(false);
  const [atrTrailingEnabled, setAtrTrailingEnabled] = useState(false);
  const [atrPeriod, setAtrPeriod] = useState("14");
  const [atrMultiplier, setAtrMultiplier] = useState("3");
  const [atrClosePercent, setAtrClosePercent] = useState("0.25");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const strategyConfig: Record<string, number> =
        strategy === "SMA_CROSSOVER"
          ? { fastPeriod: parseInt(fastPeriod), slowPeriod: parseInt(slowPeriod) }
          : { period: parseInt(movingAverage) };

      if (
        strategy === "SMA_CROSSOVER" &&
        parseInt(fastPeriod) >= parseInt(slowPeriod)
      )
        return;

      await onAdd({
        symbol: symbol.toUpperCase(),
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

      setSymbol("");
      setName("");
      setStrategy("SINGLE_SMA");
      setMovingAverage("200");
      setFastPeriod("");
      setSlowPeriod("");
      setLongLeverage("1");
      setShortLeverage("1");
      setMarginAllocation("100");
      setAtrExpanded(false);
      setAtrTrailingEnabled(false);
      setAtrPeriod("14");
      setAtrMultiplier("3");
      setAtrClosePercent("0.25");
      setOpen(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Plus className="h-4 w-4" />
          Add Currency
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-card border-border">
        <DialogHeader>
          <DialogTitle>Add New Currency</DialogTitle>
          <DialogDescription>
            Add a new cryptocurrency to track and trade with the moving average
            strategy.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <SymbolInput value={symbol} onChange={setSymbol} />
            <NameInput value={name} onChange={setName} />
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
            <LeverageInputs
              longLeverage={longLeverage}
              shortLeverage={shortLeverage}
              onLongLeverageChange={setLongLeverage}
              onShortLeverageChange={setShortLeverage}
            />
            <MarginAllocationInput value={marginAllocation} onChange={setMarginAllocation} />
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
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Adding..." : "Add Currency"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

