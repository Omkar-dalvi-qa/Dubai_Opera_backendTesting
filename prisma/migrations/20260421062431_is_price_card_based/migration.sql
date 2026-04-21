-- AlterTable
ALTER TABLE "voucher" ADD COLUMN     "is_price_card_based" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "price_card_id" INTEGER;

-- AddForeignKey
ALTER TABLE "voucher" ADD CONSTRAINT "voucher_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;
