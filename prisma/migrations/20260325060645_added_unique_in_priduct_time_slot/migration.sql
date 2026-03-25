/*
  Warnings:

  - A unique constraint covering the columns `[product_id,time_slot_range_id,is_deleted]` on the table `product_time_slot` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "product_time_slot_product_id_time_slot_range_id_is_deleted_key" ON "product_time_slot"("product_id", "time_slot_range_id", "is_deleted");
