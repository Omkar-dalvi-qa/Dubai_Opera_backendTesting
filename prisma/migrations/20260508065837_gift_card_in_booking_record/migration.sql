/*
  Warnings:

  - You are about to drop the column `reservation_status` on the `booking_record` table. All the data in the column will be lost.
  - The `payment_status` column on the `booking_record` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `booking_status` column on the `booking_record` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "booking_record" DROP COLUMN "reservation_status",
ADD COLUMN     "addon_unit_taxes" DECIMAL(10,2)[],
ADD COLUMN     "gift_card_amounts" DECIMAL(10,2)[],
ADD COLUMN     "gift_card_applied" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "gift_card_applied_amounts" DECIMAL(10,2)[],
ADD COLUMN     "gift_card_balances" DECIMAL(10,2)[],
ADD COLUMN     "gift_card_ids" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
ADD COLUMN     "gift_card_numbers" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "screen_layout_id" TEXT,
DROP COLUMN "payment_status",
ADD COLUMN     "payment_status" "payment_status",
DROP COLUMN "booking_status",
ADD COLUMN     "booking_status" "reservation_status",
ALTER COLUMN "seat_id" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "print_format_builder" ADD COLUMN     "orientation" TEXT NOT NULL DEFAULT 'PORTRAIT';

-- CreateIndex
CREATE INDEX "booking_record_booking_status_idx" ON "booking_record"("booking_status");

-- CreateIndex
CREATE INDEX "booking_record_payment_status_idx" ON "booking_record"("payment_status");

-- AddForeignKey
ALTER TABLE "cash_card_transaction" ADD CONSTRAINT "cash_card_transaction_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;
