/*
  Warnings:

  - You are about to drop the column `pdf_content` on the `print_format_builder` table. All the data in the column will be lost.
  - You are about to drop the column `sdk_content` on the `print_format_builder` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "print_format_builder" DROP COLUMN "pdf_content",
DROP COLUMN "sdk_content";

-- AddForeignKey
ALTER TABLE "print_format_builder" ADD CONSTRAINT "print_format_builder_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;
