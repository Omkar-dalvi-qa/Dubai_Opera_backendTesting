-- AlterTable
ALTER TABLE "event_seat"
ADD COLUMN     "zone_id" VARCHAR(128),
ADD COLUMN     "zone_name" VARCHAR(128);

-- CreateIndex (optional; helps filtering by zone)
CREATE INDEX "event_seat_event_id_zone_id_idx" ON "event_seat"("event_id", "zone_id");

