-- Soft-delete flags for addon_schedule_stock (align DB with schema).
ALTER TABLE "addon_schedule_stock" ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "addon_schedule_stock" ADD COLUMN IF NOT EXISTS "is_deleted" BOOLEAN NOT NULL DEFAULT false;
