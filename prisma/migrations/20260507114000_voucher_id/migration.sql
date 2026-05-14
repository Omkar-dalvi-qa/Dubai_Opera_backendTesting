-- DropForeignKey
ALTER TABLE "schedule_price_card" DROP CONSTRAINT "schedule_price_card_sale_channel_id_fkey";

-- AlterTable
ALTER TABLE "schedule_price_card" ADD COLUMN     "voucher_id" INTEGER,
ALTER COLUMN "sale_channel_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "schedule_price_card" ADD CONSTRAINT "schedule_price_card_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_price_card" ADD CONSTRAINT "schedule_price_card_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;
