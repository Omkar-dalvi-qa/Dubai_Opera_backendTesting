/*
  Warnings:

  - You are about to drop the column `sale_channel_id` on the `product_det_price_mapper` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "product_det_price_mapper" DROP CONSTRAINT "product_det_price_mapper_sale_channel_id_fkey";

-- DropIndex
DROP INDEX "product_det_price_mapper_sale_channel_id_idx";

-- AlterTable
ALTER TABLE "product_det_price_mapper" DROP COLUMN "sale_channel_id",
ADD COLUMN     "tag" TEXT;
