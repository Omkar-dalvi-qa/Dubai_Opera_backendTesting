/*
  Warnings:

  - You are about to drop the `pricing_rule_template_product` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `pricing_rule_template_sale_channel` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `product_id` to the `pricing_rule_template` table without a default value. This is not possible if the table is not empty.
  - Added the required column `sale_channel_id` to the `pricing_rule_template` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "pricing_rule_template_product" DROP CONSTRAINT "pricing_rule_template_product_pricing_rule_template_id_fkey";

-- DropForeignKey
ALTER TABLE "pricing_rule_template_product" DROP CONSTRAINT "pricing_rule_template_product_product_id_fkey";

-- DropForeignKey
ALTER TABLE "pricing_rule_template_sale_channel" DROP CONSTRAINT "pricing_rule_template_sale_channel_pricing_rule_template_i_fkey";

-- DropForeignKey
ALTER TABLE "pricing_rule_template_sale_channel" DROP CONSTRAINT "pricing_rule_template_sale_channel_sale_channel_id_fkey";

-- AlterTable
ALTER TABLE "pricing_rule_template" ADD COLUMN     "product_id" INTEGER NOT NULL,
ADD COLUMN     "sale_channel_id" INTEGER NOT NULL;

-- DropTable
DROP TABLE "pricing_rule_template_product";

-- DropTable
DROP TABLE "pricing_rule_template_sale_channel";

-- AddForeignKey
ALTER TABLE "pricing_rule_template" ADD CONSTRAINT "pricing_rule_template_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_rule_template" ADD CONSTRAINT "pricing_rule_template_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
