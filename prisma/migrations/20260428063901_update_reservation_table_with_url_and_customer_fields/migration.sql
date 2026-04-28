/*
  Warnings:

  - You are about to drop the column `receipt_pdf_url` on the `transaction_master` table. All the data in the column will be lost.
  - You are about to drop the column `ticket_pdf_url` on the `transaction_master` table. All the data in the column will be lost.

*/

-- AlterTable
ALTER TABLE "reservation" ADD COLUMN     "customer_id" INTEGER,
ADD COLUMN     "receipt_pdf_url" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "ticket_pdf_url" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "transaction_master" DROP COLUMN "receipt_pdf_url",
DROP COLUMN "ticket_pdf_url";

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
