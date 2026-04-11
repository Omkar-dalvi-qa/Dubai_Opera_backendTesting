-- AlterTable
-- Note: zone_name / gate_name are added in 20260410180000_booking_record_seat_details (runs after this migration).
ALTER TABLE "booking_record" ADD COLUMN     "is_redeemed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "redeemed_at" TIMESTAMP(3);

-- RenameIndex
ALTER INDEX "reservation_item_unique" RENAME TO "reservation_item_reservation_id_schedule_id_product_id_tick_key";
