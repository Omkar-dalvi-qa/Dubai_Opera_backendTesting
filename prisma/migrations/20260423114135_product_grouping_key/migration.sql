-- AlterTable
ALTER TABLE "business_unit" ADD COLUMN     "allow_product_grouping" BOOLEAN NOT NULL DEFAULT false;


SELECT setval(
  pg_get_serial_sequence('transaction_master', 'id'),
  999
);