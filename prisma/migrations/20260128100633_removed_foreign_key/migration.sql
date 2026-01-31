/*
  Warnings:

  - You are about to drop the column `product_time_slot_id` on the `course_instructor` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "course_instructor" DROP CONSTRAINT "course_instructor_product_time_slot_id_fkey";

-- AlterTable
ALTER TABLE "course_instructor" DROP COLUMN "product_time_slot_id";
