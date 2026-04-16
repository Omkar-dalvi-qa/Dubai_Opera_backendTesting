-- DropForeignKey
ALTER TABLE "price_card_ticket_types" DROP CONSTRAINT "price_card_ticket_types_ticket_type_id_fkey";

-- DropIndex (may already be removed by emaar_pass_auth_drop_user_id)
DROP INDEX IF EXISTS "emaar_pass_auth_user_id_idx";

-- AlterTable
ALTER TABLE "category" ADD COLUMN     "product_type" "product_type";

-- AlterTable
ALTER TABLE "det_event_price_category" ADD COLUMN     "ticket_class_id" INTEGER;

-- AlterTable
ALTER TABLE "det_event_price_type" ADD COLUMN     "price_card_id" INTEGER;

-- AlterTable
ALTER TABLE "price_card" ADD COLUMN     "price_on_class" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "price_card_ticket_types" ALTER COLUMN "ticket_type_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "price_card_ticket_types" ADD CONSTRAINT "price_card_ticket_types_ticket_type_id_fkey" FOREIGN KEY ("ticket_type_id") REFERENCES "ticket_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "det_event_price_category" ADD CONSTRAINT "det_event_price_category_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "det_event_price_type" ADD CONSTRAINT "det_event_price_type_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;
