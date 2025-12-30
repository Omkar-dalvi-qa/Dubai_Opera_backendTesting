/*
  Warnings:

  - A unique constraint covering the columns `[name]` on the table `image_set` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "wp_product_pricing_rules" ADD COLUMN     "pricing_rule_master_id" INTEGER;

-- CreateTable
CREATE TABLE "pricing_rule_master" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pricing_rule_master_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "image_set_name_key" ON "image_set"("name");

-- AddForeignKey
ALTER TABLE "wp_product_pricing_rules" ADD CONSTRAINT "wp_product_pricing_rules_pricing_rule_master_id_fkey" FOREIGN KEY ("pricing_rule_master_id") REFERENCES "pricing_rule_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;
