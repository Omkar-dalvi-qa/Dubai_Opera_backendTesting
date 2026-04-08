-- CreateIndex
-- Prevent reserving the same seat twice within the same schedule.
-- Note: `seat_id` is nullable; PostgreSQL allows multiple NULLs in a UNIQUE index.
CREATE UNIQUE INDEX "event_booked_seat_schedule_id_seat_id_key"
ON "event_booked_seat"("schedule_id", "seat_id");

