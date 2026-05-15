-- AlterTable
ALTER TABLE "addon_schedule_stock" RENAME CONSTRAINT "product_addon_schedule_stock_pkey" TO "addon_schedule_stock_pkey";

-- CreateTable
CREATE TABLE "schedule_sale_channel_override" (
    "id" SERIAL NOT NULL,
    "schedule_id" INTEGER NOT NULL,
    "sale_channel_id" INTEGER NOT NULL,
    "distributor_ids" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "schedule_sale_channel_override_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "schedule_sale_channel_override_schedule_id_idx" ON "schedule_sale_channel_override"("schedule_id");

-- CreateIndex
CREATE INDEX "schedule_sale_channel_override_sale_channel_id_idx" ON "schedule_sale_channel_override"("sale_channel_id");

-- CreateIndex
CREATE UNIQUE INDEX "schedule_sale_channel_override_schedule_id_sale_channel_id_key" ON "schedule_sale_channel_override"("schedule_id", "sale_channel_id");

-- RenameForeignKey
ALTER TABLE "addon_schedule_stock" RENAME CONSTRAINT "product_addon_schedule_stock_addon_id_fkey" TO "addon_schedule_stock_addon_id_fkey";

-- RenameForeignKey
ALTER TABLE "addon_schedule_stock" RENAME CONSTRAINT "product_addon_schedule_stock_product_id_fkey" TO "addon_schedule_stock_product_id_fkey";

-- RenameForeignKey
ALTER TABLE "addon_schedule_stock" RENAME CONSTRAINT "product_addon_schedule_stock_schedule_id_fkey" TO "addon_schedule_stock_schedule_id_fkey";

-- AddForeignKey
ALTER TABLE "schedule_sale_channel_override" ADD CONSTRAINT "schedule_sale_channel_override_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_sale_channel_override" ADD CONSTRAINT "schedule_sale_channel_override_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "product_addon_schedule_stock_addon_id_idx" RENAME TO "addon_schedule_stock_addon_id_idx";

-- RenameIndex
ALTER INDEX "product_addon_schedule_stock_product_id_idx" RENAME TO "addon_schedule_stock_product_id_idx";

-- RenameIndex
ALTER INDEX "product_addon_schedule_stock_schedule_id_idx" RENAME TO "addon_schedule_stock_schedule_id_idx";

-- RenameIndex
ALTER INDEX "product_addon_schedule_stock_unique" RENAME TO "addon_schedule_stock_product_id_addon_id_schedule_id_key";
