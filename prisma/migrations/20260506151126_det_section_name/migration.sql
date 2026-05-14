/*
  Warnings:

  - The `det_category_id` column on the `price_card_class` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "price_card_class" ADD COLUMN     "det_category_code" TEXT,
ADD COLUMN     "det_section_name" TEXT,
DROP COLUMN "det_category_id",
ADD COLUMN     "det_category_id" INTEGER;
