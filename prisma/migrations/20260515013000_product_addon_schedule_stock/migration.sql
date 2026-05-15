-- CreateTable
CREATE TABLE "product_addon_schedule_stock" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "addon_id" INTEGER NOT NULL,
    "schedule_id" INTEGER NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_addon_schedule_stock_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "product_addon_schedule_stock_product_id_idx" ON "product_addon_schedule_stock"("product_id");

-- CreateIndex
CREATE INDEX "product_addon_schedule_stock_addon_id_idx" ON "product_addon_schedule_stock"("addon_id");

-- CreateIndex
CREATE INDEX "product_addon_schedule_stock_schedule_id_idx" ON "product_addon_schedule_stock"("schedule_id");

-- CreateIndex
CREATE UNIQUE INDEX "product_addon_schedule_stock_unique" ON "product_addon_schedule_stock"("product_id", "addon_id", "schedule_id");

-- AddForeignKey
ALTER TABLE "product_addon_schedule_stock" ADD CONSTRAINT "product_addon_schedule_stock_addon_id_fkey" FOREIGN KEY ("addon_id") REFERENCES "addon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_addon_schedule_stock" ADD CONSTRAINT "product_addon_schedule_stock_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_addon_schedule_stock" ADD CONSTRAINT "product_addon_schedule_stock_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
