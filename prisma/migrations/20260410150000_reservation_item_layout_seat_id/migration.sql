-- Add editor/layout seat identifier to reservation_item.
-- This stores the seat's `sl_meta_data.id` (e.g. "wkywnmnwv") from the seat layout editor.

ALTER TABLE "reservation_item"
ADD COLUMN IF NOT EXISTS "layout_seat_id" VARCHAR(64);

CREATE INDEX IF NOT EXISTS "reservation_item_layout_seat_id_idx"
ON "reservation_item" ("layout_seat_id");

