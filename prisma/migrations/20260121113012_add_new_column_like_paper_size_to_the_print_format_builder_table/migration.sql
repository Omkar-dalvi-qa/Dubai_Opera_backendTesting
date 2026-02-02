/*
  Warnings:

  - Added the required column `paper_height` to the `print_format_builder` table without a default value. This is not possible if the table is not empty.
  - Added the required column `paper_size` to the `print_format_builder` table without a default value. This is not possible if the table is not empty.
  - Added the required column `paper_width` to the `print_format_builder` table without a default value. This is not possible if the table is not empty.
  - Made the column `format_type` on table `print_format_builder` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "print_format_builder" ADD COLUMN     "paper_height" INTEGER NOT NULL,
ADD COLUMN     "paper_size" TEXT NOT NULL,
ADD COLUMN     "paper_width" INTEGER NOT NULL,
ALTER COLUMN "format_type" SET NOT NULL;
