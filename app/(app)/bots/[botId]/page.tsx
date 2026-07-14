"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useDashboard, useHyperliquidPrices } from "@/hooks";
import { StatsCards } from "@/components/stats-cards";
import { EditCurrencyDialog } from "@/components/edit-currency-dialog";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DashboardSkeleton } from "@/components/skeletons";
import {
  DashboardHeader,
  WalletWarning,
  PerformanceSummaryCard,
  BalanceHistoryCard,
  CurrenciesSection,
  TradeHistoryCard,
  DashboardFooter,
} from "@/components/dashboard";
import type { Currency } from "@/types";

export default function BotDashboard() {
  const { botId } = useParams<{ botId: string }>();
  const {
    currencies,
    bot,
    trades,
    stats,
    wallet,
    walletHistory,
    positionHistory,
    positionSummary,
    loading,
    addCurrency,
    toggleCurrency,
    editCurrency,
    deleteCurrency,
    closePosition,
    closeAllPositions,
  } = useDashboard(botId);

  const { prices: livePrices } = useHyperliquidPrices();

  const [closingAll, setClosingAll] = useState(false);
  const [editingCurrency, setEditingCurrency] = useState<Currency | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [closeAllDialogOpen, setCloseAllDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [currencyToDelete, setCurrencyToDelete] = useState<string | null>(null);

  const handleOpenDeleteDialog = (id: string) => {
    setCurrencyToDelete(id);
    setDeleteDialogOpen(true);
  };

  const handleDeleteCurrency = async () => {
    if (!currencyToDelete) return;
    setDeleteDialogOpen(false);
    await deleteCurrency(currencyToDelete);
    setCurrencyToDelete(null);
  };

  const handleOpenEditDialog = (currency: Currency) => {
    setEditingCurrency(currency);
    setEditDialogOpen(true);
  };

  const handleCloseAllPositions = async () => {
    setCloseAllDialogOpen(false);
    setClosingAll(true);
    await closeAllPositions();
    setClosingAll(false);
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="min-h-screen bg-black relative z-10">
      <DashboardHeader bot={bot} />

      <main className="mx-auto max-w-7xl px-6 py-8">
        {wallet && !wallet.configured && <WalletWarning />}

        {stats && <StatsCards stats={stats} walletBalance={wallet?.balance ?? 0} />}

        <CurrenciesSection
          currencies={currencies}
          positions={wallet?.positions}
          livePrices={livePrices}
          onAdd={addCurrency}
          onToggleActive={toggleCurrency}
          onDelete={handleOpenDeleteDialog}
          onEdit={handleOpenEditDialog}
          onClosePosition={closePosition}
          onCloseAll={() => setCloseAllDialogOpen(true)}
          closingAll={closingAll}
        />

        {positionSummary && (
          <PerformanceSummaryCard
            summary={positionSummary}
            positionHistory={positionHistory}
          />
        )}

        <BalanceHistoryCard snapshots={walletHistory} />

        <TradeHistoryCard trades={trades} />

        <DashboardFooter walletAddress={wallet?.walletAddress} />
      </main>

      <EditCurrencyDialog
        currency={editingCurrency}
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        onSave={editCurrency}
      />

      <ConfirmDialog
        open={closeAllDialogOpen}
        onOpenChange={setCloseAllDialogOpen}
        title="Close All Positions"
        description="This will close ALL open positions immediately at market price. This action cannot be undone. Are you sure you want to proceed?"
        confirmText="Close All"
        onConfirm={handleCloseAllPositions}
        variant="destructive"
      />

      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          setDeleteDialogOpen(open);
          if (!open) setCurrencyToDelete(null);
        }}
        title="Delete Currency"
        description={`Are you sure you want to delete ${
          currencies.find((c) => c.id === currencyToDelete)?.symbol ?? "this currency"
        }? This will remove it from tracking but will not close any open positions.`}
        confirmText="Delete"
        onConfirm={handleDeleteCurrency}
        variant="destructive"
      />
    </div>
  );
}
