-- Add entry-gate metadata to booked seats
ALTER TABLE "event_booked_seat"
  ADD COLUMN IF NOT EXISTS "gate_zone_id" VARCHAR(64),
  ADD COLUMN IF NOT EXISTS "gate_name" VARCHAR(128);

