-- AlterTable
ALTER TABLE "booking_record" ADD COLUMN     "amount_collectable_from_bank" DECIMAL(10,2),
ADD COLUMN     "bank_id" INTEGER,
ADD COLUMN     "bank_name" TEXT,
ADD COLUMN     "bin_range_end" TEXT,
ADD COLUMN     "bin_range_id" INTEGER,
ADD COLUMN     "bin_range_name" TEXT,
ADD COLUMN     "bin_range_start" TEXT,
ADD COLUMN     "card_network_id" INTEGER,
ADD COLUMN     "card_network_name" TEXT;

-- AlterTable
ALTER TABLE "voucher" ALTER COLUMN "blackout_dates" DROP DEFAULT,
ALTER COLUMN "valid_days" DROP DEFAULT;
