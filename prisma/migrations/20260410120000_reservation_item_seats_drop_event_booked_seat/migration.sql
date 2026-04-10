-- CreateEnum
CREATE TYPE "reservation_seat_zone_type" AS ENUM ('SEAT', 'TABLE_SEAT', 'OPEN');

-- AlterTable: extend reservation_item for per-seat EVENT holds; drop legacy seat-hold table if present
DROP INDEX IF EXISTS "reservation_item_reservation_id_schedule_id_product_id_tick_key";
DROP INDEX IF EXISTS "reservation_item_unique";

ALTER TABLE "reservation_item"
  ADD COLUMN IF NOT EXISTS "seat_slot_key" VARCHAR(256) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "product_type" "product_type",
  ADD COLUMN IF NOT EXISTS "seat_chart_id" VARCHAR(128),
  ADD COLUMN IF NOT EXISTS "zone_type" "reservation_seat_zone_type",
  ADD COLUMN IF NOT EXISTS "zone_id" VARCHAR(128),
  ADD COLUMN IF NOT EXISTS "zone_name" VARCHAR(128),
  ADD COLUMN IF NOT EXISTS "gate_id" VARCHAR(128),
  ADD COLUMN IF NOT EXISTS "gate_name" VARCHAR(128),
  ADD COLUMN IF NOT EXISTS "seat_row_name" VARCHAR(32) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "seat_number" VARCHAR(64) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "is_booked" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "is_reserved" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "event_seat_id" INTEGER;

-- Drop legacy table (name fixed for migration history)
DROP TABLE IF EXISTS "event_booked_seat";

-- ForeignKey
ALTER TABLE "reservation_item" DROP CONSTRAINT IF EXISTS "reservation_item_event_seat_id_fkey";
ALTER TABLE "reservation_item"
  ADD CONSTRAINT "reservation_item_event_seat_id_fkey"
  FOREIGN KEY ("event_seat_id") REFERENCES "event_seat"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Unique + indexes (match Prisma schema)
CREATE UNIQUE INDEX IF NOT EXISTS "reservation_item_unique"
  ON "reservation_item"("reservation_id", "schedule_id", "product_id", "ticket_class_id", "ticket_type_id", "seat_slot_key");

CREATE INDEX IF NOT EXISTS "reservation_item_schedule_id_is_reserved_idx"
  ON "reservation_item"("schedule_id", "is_reserved");

CREATE INDEX IF NOT EXISTS "reservation_item_schedule_id_seat_chart_id_idx"
  ON "reservation_item"("schedule_id", "seat_chart_id");

CREATE INDEX IF NOT EXISTS "reservation_item_event_seat_id_idx"
  ON "reservation_item"("event_seat_id");
