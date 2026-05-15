-- Per-schedule sale channel overrides (with distributors for third-party channels).
ALTER TABLE "schedule_sale_channel_override" ADD COLUMN IF NOT EXISTS "distributor_ids" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[];

-- Dedupe any legacy duplicate (schedule_id, sale_channel_id) rows before unique index.
DELETE FROM "schedule_sale_channel_override" a
USING "schedule_sale_channel_override" b
WHERE a.id > b.id
  AND a."schedule_id" = b."schedule_id"
  AND a."sale_channel_id" = b."sale_channel_id";

CREATE UNIQUE INDEX IF NOT EXISTS "schedule_sale_channel_override_unique"
  ON "schedule_sale_channel_override" ("schedule_id", "sale_channel_id");
