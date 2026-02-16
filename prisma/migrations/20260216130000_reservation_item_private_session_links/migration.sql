-- AlterTable
ALTER TABLE "reservation_item" ADD COLUMN "linked_product_id" INTEGER;
ALTER TABLE "reservation_item" ADD COLUMN "private_session_config_id" INTEGER;

-- AddForeignKey
ALTER TABLE "reservation_item" ADD CONSTRAINT "reservation_item_linked_product_id_fkey" FOREIGN KEY ("linked_product_id") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item" ADD CONSTRAINT "reservation_item_private_session_config_id_fkey" FOREIGN KEY ("private_session_config_id") REFERENCES "private_session_config"("id") ON DELETE SET NULL ON UPDATE CASCADE;
