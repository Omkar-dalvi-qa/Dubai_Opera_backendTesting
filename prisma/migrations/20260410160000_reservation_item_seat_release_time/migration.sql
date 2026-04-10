-- Add per-seat release timestamp for EVENT seat holds.

ALTER TABLE "reservation_item"
ADD COLUMN IF NOT EXISTS "seat_release_time" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "reservation_item_seat_release_time_idx"
ON "reservation_item" ("seat_release_time");

