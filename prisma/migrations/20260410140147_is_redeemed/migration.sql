-- AlterTable
ALTER TABLE "booking_record" ADD COLUMN     "is_redeemed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "redeemed_at" TIMESTAMP(3),
ALTER COLUMN "zone_name" SET DATA TYPE TEXT,
ALTER COLUMN "gate_name" SET DATA TYPE TEXT;

-- RenameIndex
ALTER INDEX "reservation_item_unique" RENAME TO "reservation_item_reservation_id_schedule_id_product_id_tick_key";
