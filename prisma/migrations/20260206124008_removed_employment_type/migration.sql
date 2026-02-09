/*
  Warnings:

  - You are about to drop the column `enrollment_type` on the `product` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "product" DROP COLUMN "enrollment_type";

-- DropEnum
DROP TYPE "enrollment_type";
