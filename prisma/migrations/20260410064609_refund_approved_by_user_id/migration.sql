-- AlterTable
ALTER TABLE "transaction_master" ADD COLUMN     "refund_approved_by_user_id" INTEGER;

-- AddForeignKey
ALTER TABLE "transaction_master" ADD CONSTRAINT "transaction_master_refund_approved_by_user_id_fkey" FOREIGN KEY ("refund_approved_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
