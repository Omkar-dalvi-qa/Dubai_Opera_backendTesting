/*
  Warnings:

  - You are about to drop the `distributor_setting` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `api_key` to the `distributor` table without a default value. This is not possible if the table is not empty.
  - Added the required column `api_secret` to the `distributor` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "distributor_setting" DROP CONSTRAINT "distributor_setting_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "distributor_setting" DROP CONSTRAINT "distributor_setting_distributor_id_fkey";

-- DropForeignKey
ALTER TABLE "distributor_setting" DROP CONSTRAINT "distributor_setting_product_id_fkey";

-- DropForeignKey
ALTER TABLE "distributor_setting" DROP CONSTRAINT "distributor_setting_sale_channel_id_fkey";

-- AlterTable
ALTER TABLE "distributor" ADD COLUMN     "api_key" TEXT NOT NULL,
ADD COLUMN     "api_secret" TEXT NOT NULL,
ADD COLUMN     "end_date" TIMESTAMP(3),
ADD COLUMN     "settings_json" JSONB,
ADD COLUMN     "start_date" TIMESTAMP(3);

-- DropTable
DROP TABLE "distributor_setting";

-- CreateTable
CREATE TABLE "distributor_business_unit" (
    "id" SERIAL NOT NULL,
    "distributor_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "distributor_business_unit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "distributor_products" (
    "id" SERIAL NOT NULL,
    "distributor_id" INTEGER NOT NULL,
    "product_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "distributor_products_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "distributor_business_unit_distributor_id_idx" ON "distributor_business_unit"("distributor_id");

-- CreateIndex
CREATE INDEX "distributor_business_unit_business_unit_id_idx" ON "distributor_business_unit"("business_unit_id");

-- CreateIndex
CREATE INDEX "distributor_business_unit_distributor_id_business_unit_id_idx" ON "distributor_business_unit"("distributor_id", "business_unit_id");

-- CreateIndex
CREATE INDEX "distributor_products_distributor_id_idx" ON "distributor_products"("distributor_id");

-- CreateIndex
CREATE INDEX "distributor_products_product_id_idx" ON "distributor_products"("product_id");

-- CreateIndex
CREATE INDEX "distributor_products_distributor_id_product_id_idx" ON "distributor_products"("distributor_id", "product_id");

-- AddForeignKey
ALTER TABLE "distributor_business_unit" ADD CONSTRAINT "distributor_business_unit_distributor_id_fkey" FOREIGN KEY ("distributor_id") REFERENCES "distributor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributor_business_unit" ADD CONSTRAINT "distributor_business_unit_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributor_products" ADD CONSTRAINT "distributor_products_distributor_id_fkey" FOREIGN KEY ("distributor_id") REFERENCES "distributor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributor_products" ADD CONSTRAINT "distributor_products_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
