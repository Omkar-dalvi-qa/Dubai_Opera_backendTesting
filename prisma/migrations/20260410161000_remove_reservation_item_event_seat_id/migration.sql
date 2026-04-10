-- Remove reservation_item.event_seat_id (no longer used).
-- We now block seats using composite (seat_chart_id + zone_id + row + number) and editor layout seat id.

DO $$
BEGIN
  -- Drop FK if present
  IF EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_type = 'FOREIGN KEY'
      AND table_name = 'reservation_item'
      AND constraint_name = 'reservation_item_event_seat_id_fkey'
  ) THEN
    ALTER TABLE "reservation_item" DROP CONSTRAINT "reservation_item_event_seat_id_fkey";
  END IF;
END $$;

DROP INDEX IF EXISTS "reservation_item_event_seat_id_idx";

ALTER TABLE "reservation_item"
DROP COLUMN IF EXISTS "event_seat_id";

