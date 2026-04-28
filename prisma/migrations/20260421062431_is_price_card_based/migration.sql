-- AlterTable
ALTER TABLE "voucher"
ADD COLUMN IF NOT EXISTS "is_price_card_based" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "price_card_id" INTEGER;

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'voucher_price_card_id_fkey'
  ) THEN
    ALTER TABLE "voucher"
    ADD CONSTRAINT "voucher_price_card_id_fkey"
    FOREIGN KEY ("price_card_id")
    REFERENCES "price_card"("id")
    ON DELETE SET NULL
    ON UPDATE CASCADE;
  END IF;
END
$$;
