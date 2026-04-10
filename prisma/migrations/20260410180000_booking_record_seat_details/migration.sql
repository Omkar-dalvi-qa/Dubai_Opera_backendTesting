-- Add zone_name and gate_name to booking_record for denormalized seat detail reporting.
ALTER TABLE "booking_record"
  ADD COLUMN IF NOT EXISTS "zone_name" VARCHAR(255),
  ADD COLUMN IF NOT EXISTS "gate_name" VARCHAR(255);
