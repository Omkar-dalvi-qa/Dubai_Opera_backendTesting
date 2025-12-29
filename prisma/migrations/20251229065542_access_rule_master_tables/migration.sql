/*
  Warnings:

  - You are about to drop the column `product_id` on the `wp_product_access_rules` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "wp_product_access_rules" DROP CONSTRAINT "wp_product_access_rules_product_id_fkey";

-- AlterTable
ALTER TABLE "wp_product_access_rules" DROP COLUMN "product_id";

-- CreateTable
CREATE TABLE "access_rule_product" (
    "id" SERIAL NOT NULL,
    "access_rule_id" INTEGER NOT NULL,
    "product_id" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "access_rule_product_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "access_rule_product_access_rule_id_product_id_key" ON "access_rule_product"("access_rule_id", "product_id");

-- AddForeignKey
ALTER TABLE "access_rule_product" ADD CONSTRAINT "access_rule_product_access_rule_id_fkey" FOREIGN KEY ("access_rule_id") REFERENCES "wp_product_access_rules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_rule_product" ADD CONSTRAINT "access_rule_product_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
