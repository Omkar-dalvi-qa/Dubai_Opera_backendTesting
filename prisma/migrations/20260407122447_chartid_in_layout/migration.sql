/*
  Warnings:

  - A unique constraint covering the columns `[chart_id]` on the table `screen_layout` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "screen_layout" ADD COLUMN     "chart_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "screen_layout_chart_id_key" ON "screen_layout"("chart_id");
