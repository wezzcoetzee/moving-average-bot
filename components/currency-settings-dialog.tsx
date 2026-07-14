"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Pencil, Trash2 } from "lucide-react";
import type { Currency } from "@/types";

interface CurrencySettingsDialogProps {
  currency: Currency;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggleActive: (id: string, isActive: boolean) => void;
  onEdit: (currency: Currency) => void;
  onDelete: (id: string) => void;
}

export function CurrencySettingsDialog({
  currency,
  open,
  onOpenChange,
  onToggleActive,
  onEdit,
  onDelete,
}: CurrencySettingsDialogProps) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const handleToggle = (checked: boolean) => {
    onToggleActive(currency.id, checked);
  };

  const handleEdit = () => {
    onOpenChange(false);
    onEdit(currency);
  };

  const handleDelete = () => {
    setConfirmDeleteOpen(false);
    onOpenChange(false);
    onDelete(currency.id);
  };

  return (
    <>
      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title={`Delete ${currency.symbol}?`}
        description="This will permanently remove this currency and its configuration. Open positions will not be closed."
        confirmText="Delete"
        variant="destructive"
        onConfirm={handleDelete}
      />
      <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Settings: {currency.symbol}</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Trading Status</p>
              <p className="text-sm text-muted-foreground">
                {currency.isActive ? "Bot will trade this currency" : "Bot will skip this currency"}
              </p>
            </div>
            <Switch
              checked={currency.isActive}
              onCheckedChange={handleToggle}
            />
          </div>

          <Separator />

          <div className="space-y-3">
            <p className="text-sm font-medium text-muted-foreground">Configuration</p>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-muted-foreground">Strategy</span>
                <p className="font-medium">
                  {currency.strategy === "SMA_CROSSOVER"
                    ? `Crossover ${currency.strategyConfig.fastPeriod}/${currency.strategyConfig.slowPeriod}`
                    : `SMA ${currency.strategyConfig.period} days`}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Margin Allocation</span>
                <p className="font-medium">${currency.marginAllocation.toLocaleString()}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Long Leverage</span>
                <p className="font-medium">{currency.longLeverage}x</p>
              </div>
              <div>
                <span className="text-muted-foreground">Short Leverage</span>
                <p className="font-medium">{currency.shortLeverage}x</p>
              </div>
            </div>
          </div>

          <Button
            variant="outline"
            className="w-full gap-2"
            onClick={handleEdit}
          >
            <Pencil className="h-4 w-4" />
            Edit Settings
          </Button>

          <Separator />

          <div className="space-y-3">
            <p className="text-sm font-medium text-destructive">Danger Zone</p>
            <Button
              variant="outline"
              className="w-full gap-2 border-destructive/50 text-destructive hover:bg-destructive hover:text-destructive-foreground"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
              Delete Currency
            </Button>
          </div>
        </div>
      </DialogContent>
      </Dialog>
    </>
  );
}
