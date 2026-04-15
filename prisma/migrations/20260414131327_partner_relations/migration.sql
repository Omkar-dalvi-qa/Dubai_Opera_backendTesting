-- AlterTable
ALTER TABLE "booking_record" ADD COLUMN     "partner_id" INTEGER,
ADD COLUMN     "partner_name" TEXT;

-- AlterTable
ALTER TABLE "reservation" ADD COLUMN     "partner_id" INTEGER;

-- AlterTable
ALTER TABLE "transaction_master" ADD COLUMN     "partner_id" INTEGER;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "event_partner"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_master" ADD CONSTRAINT "transaction_master_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "event_partner"("id") ON DELETE SET NULL ON UPDATE CASCADE;
