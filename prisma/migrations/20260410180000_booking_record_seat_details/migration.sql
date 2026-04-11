-- Add zone_name and gate_name to booking_record for denormalized seat detail reporting.
ALTER TABLE "booking_record"
  ADD COLUMN IF NOT EXISTS "zone_name" TEXT,
  ADD COLUMN IF NOT EXISTS "gate_name" TEXT;
