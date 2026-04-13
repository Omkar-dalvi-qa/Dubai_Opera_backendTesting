-- Seat swap / refund line states
ALTER TYPE "reservation_item_seat_status" ADD VALUE IF NOT EXISTS 'SWAP';
ALTER TYPE "reservation_item_seat_status" ADD VALUE IF NOT EXISTS 'REFUND';

-- Link new seat line back to swapped-out line
ALTER TABLE "reservation_item" ADD COLUMN IF NOT EXISTS "swap_from_id" INTEGER;
CREATE INDEX IF NOT EXISTS "reservation_item_swap_from_id_idx" ON "reservation_item"("swap_from_id");
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'reservation_item_swap_from_id_fkey'
  ) THEN
    ALTER TABLE "reservation_item"
      ADD CONSTRAINT "reservation_item_swap_from_id_fkey"
      FOREIGN KEY ("swap_from_id") REFERENCES "reservation_item"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Transaction flags
ALTER TABLE "transaction_master" ADD COLUMN IF NOT EXISTS "is_swapped" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "transaction_master" ADD COLUMN IF NOT EXISTS "is_refunded" BOOLEAN NOT NULL DEFAULT false;
