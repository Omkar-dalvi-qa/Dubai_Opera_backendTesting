/*
  Warnings:

  - You are about to drop the `product_det_price_mapper` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "product_det_price_mapper" DROP CONSTRAINT "product_det_price_mapper_price_card_id_fkey";

-- DropForeignKey
ALTER TABLE "product_det_price_mapper" DROP CONSTRAINT "product_det_price_mapper_product_id_fkey";

-- DropForeignKey
ALTER TABLE "product_det_price_mapper" DROP CONSTRAINT "product_det_price_mapper_schedule_id_fkey";

-- DropTable
DROP TABLE "product_det_price_mapper";

-- CreateTable
CREATE TABLE "event_pricing" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "ticket_class_id" INTEGER NOT NULL,
    "ticket_type_id" INTEGER NOT NULL,
    "det_category" TEXT,
    "det_category_id" TEXT,
    "det_section" TEXT,
    "det_section_code" TEXT,
    "price" DECIMAL(10,2) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_pricing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "det_event_performance" (
    "id" SERIAL NOT NULL,
    "event_id" INTEGER NOT NULL,
    "performance_json" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "det_event_performance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "event_pricing_product_id_idx" ON "event_pricing"("product_id");

-- CreateIndex
CREATE INDEX "event_pricing_ticket_class_id_idx" ON "event_pricing"("ticket_class_id");

-- CreateIndex
CREATE INDEX "event_pricing_ticket_type_id_idx" ON "event_pricing"("ticket_type_id");

-- AddForeignKey
ALTER TABLE "event_pricing" ADD CONSTRAINT "event_pricing_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_pricing" ADD CONSTRAINT "event_pricing_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_pricing" ADD CONSTRAINT "event_pricing_ticket_type_id_fkey" FOREIGN KEY ("ticket_type_id") REFERENCES "ticket_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "det_event_performance" ADD CONSTRAINT "det_event_performance_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "det_event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
