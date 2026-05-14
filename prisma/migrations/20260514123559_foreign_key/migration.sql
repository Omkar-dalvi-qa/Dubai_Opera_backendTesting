/*
  Warnings:

  - Added the required column `screen_layout_id` to the `layout_geometry` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "layout_geometry" ADD COLUMN     "screen_layout_id" INTEGER NOT NULL;

-- CreateIndex
CREATE INDEX "layout_geometry_screen_layout_id_idx" ON "layout_geometry"("screen_layout_id");

-- AddForeignKey
ALTER TABLE "layout_geometry" ADD CONSTRAINT "layout_geometry_screen_layout_id_fkey" FOREIGN KEY ("screen_layout_id") REFERENCES "screen_layout"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
