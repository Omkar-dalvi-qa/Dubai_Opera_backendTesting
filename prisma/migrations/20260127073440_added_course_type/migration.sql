/*
  Warnings:

  - You are about to drop the column `duration_minutes` on the `product` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "course_type" AS ENUM ('FIXED', 'FLEXIBLE');

-- AlterTable
ALTER TABLE "product" DROP COLUMN "duration_minutes",
ADD COLUMN     "course_type" "course_type";
