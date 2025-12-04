-- AlterTable
ALTER TABLE "schedule" ADD COLUMN IF NOT EXISTS "price_card_id" TEXT;

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'schedule_price_card_id_fkey'
    ) THEN
        ALTER TABLE "schedule" ADD CONSTRAINT "schedule_price_card_id_fkey" 
        FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") 
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;