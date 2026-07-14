-- CreateIndex
CREATE INDEX "trades_status_currency_id_idx" ON "trades"("status", "currency_id");
