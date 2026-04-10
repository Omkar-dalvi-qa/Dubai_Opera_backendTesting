-- AlterTable
ALTER TABLE "transaction_master" ADD COLUMN     "refunded_amount" DECIMAL(10,2),
ADD COLUMN     "void_datetime" TIMESTAMP(3);
