-- DropForeignKey
ALTER TABLE "event_config" DROP CONSTRAINT "event_config_price_card_id_fkey";

-- AlterTable
ALTER TABLE "event_config" ALTER COLUMN "price_card_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "event_config" ADD CONSTRAINT "event_config_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;
