/*
  Warnings:

  - You are about to drop the `price_card_schedule_product_sale_channel_mapping` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "price_card_schedule_product_sale_channel_mapping" DROP CONSTRAINT "price_card_schedule_product_sale_channel_mapping_price_car_fkey";

-- DropForeignKey
ALTER TABLE "price_card_schedule_product_sale_channel_mapping" DROP CONSTRAINT "price_card_schedule_product_sale_channel_mapping_product_i_fkey";

-- DropForeignKey
ALTER TABLE "price_card_schedule_product_sale_channel_mapping" DROP CONSTRAINT "price_card_schedule_product_sale_channel_mapping_sale_chan_fkey";

-- DropForeignKey
ALTER TABLE "price_card_schedule_product_sale_channel_mapping" DROP CONSTRAINT "price_card_schedule_product_sale_channel_mapping_schedule__fkey";

-- AlterTable
ALTER TABLE "price_card_class" ADD COLUMN     "det_category_id" TEXT,
ADD COLUMN     "det_type_code" TEXT,
ADD COLUMN     "det_type_id" TEXT;

-- DropTable
DROP TABLE "price_card_schedule_product_sale_channel_mapping";

-- CreateTable
CREATE TABLE "product_det_price_mapper" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "price_card_id" INTEGER NOT NULL,
    "schedule_id" INTEGER NOT NULL,
    "sale_channel_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "product_det_price_mapper_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "product_det_price_mapper_price_card_id_idx" ON "product_det_price_mapper"("price_card_id");

-- CreateIndex
CREATE INDEX "product_det_price_mapper_schedule_id_idx" ON "product_det_price_mapper"("schedule_id");

-- CreateIndex
CREATE INDEX "product_det_price_mapper_product_id_idx" ON "product_det_price_mapper"("product_id");

-- CreateIndex
CREATE INDEX "product_det_price_mapper_sale_channel_id_idx" ON "product_det_price_mapper"("sale_channel_id");

-- AddForeignKey
ALTER TABLE "product_det_price_mapper" ADD CONSTRAINT "product_det_price_mapper_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_det_price_mapper" ADD CONSTRAINT "product_det_price_mapper_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_det_price_mapper" ADD CONSTRAINT "product_det_price_mapper_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_det_price_mapper" ADD CONSTRAINT "product_det_price_mapper_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE SET NULL ON UPDATE CASCADE;
