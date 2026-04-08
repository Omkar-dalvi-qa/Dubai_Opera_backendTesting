-- AlterTable
ALTER TABLE "event_booked_seat"
ADD COLUMN "seat_id" INTEGER;

-- CreateIndex
CREATE INDEX "event_booked_seat_seat_id_idx" ON "event_booked_seat"("seat_id");

-- AddForeignKey
ALTER TABLE "event_booked_seat"
ADD CONSTRAINT "event_booked_seat_seat_id_fkey"
FOREIGN KEY ("seat_id") REFERENCES "event_seat"("id") ON DELETE SET NULL ON UPDATE CASCADE;

