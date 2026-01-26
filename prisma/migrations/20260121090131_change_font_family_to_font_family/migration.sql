/*
  Warnings:

  - You are about to drop the column `fontFamily` on the `print_format_builder` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "print_format_builder" DROP COLUMN "fontFamily",
ADD COLUMN     "font_family" TEXT;
