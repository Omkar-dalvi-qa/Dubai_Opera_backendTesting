-- DropIndex
DROP INDEX "event_config_product_id_date_time_slot_id_is_deleted_key";

CREATE UNIQUE INDEX IF NOT EXISTS "uq_event_config_product_id_date_time_slot_id_is_deleted_key"
ON "event_config" ("product_id", "date", "time_slot_id", "is_deleted")
WHERE "is_deleted" = false AND "is_active" = true;