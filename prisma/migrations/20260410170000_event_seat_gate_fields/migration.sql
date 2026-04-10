-- Add gate_id and gate_name columns to event_seat.
-- These are populated from sl_meta_data.entry_gate_zone_id / entry_gate_name
-- when seats are synced from the layout, so the POS can display the correct
-- entry point on the booking confirmation.

ALTER TABLE "event_seat"
  ADD COLUMN IF NOT EXISTS "gate_id"   VARCHAR(128),
  ADD COLUMN IF NOT EXISTS "gate_name" VARCHAR(128);
