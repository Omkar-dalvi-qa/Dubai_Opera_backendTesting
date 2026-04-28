ALTER TYPE "CashCardTransactionType" ADD VALUE IF NOT EXISTS 'DEBIT';

ALTER TABLE "cash_card_transaction"
ADD COLUMN "reservation_id" INTEGER;

ALTER TABLE "cash_card_transaction"
ADD CONSTRAINT "cash_card_transaction_reservation_id_fkey"
FOREIGN KEY ("reservation_id") REFERENCES "reservation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "cash_card_transaction_reservation_id_idx"
ON "cash_card_transaction"("reservation_id");
