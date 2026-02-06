/*
  Warnings:

  - A unique constraint covering the columns `[product_id,days_per_week,session_count,is_deleted]` on the table `course_pricing` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "course_pricing_product_id_days_per_week_is_deleted_key";

-- AlterTable
ALTER TABLE "course_pricing" ADD COLUMN     "pricing_type" TEXT,
ADD COLUMN     "session_count" INTEGER,
ALTER COLUMN "days_per_week" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "course_pricing_product_id_days_per_week_session_count_is_de_key" ON "course_pricing"("product_id", "days_per_week", "session_count", "is_deleted");
