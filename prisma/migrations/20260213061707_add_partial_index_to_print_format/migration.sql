CREATE UNIQUE INDEX unique_active_print_format
ON "print_format_builder" ("business_unit_id", "format_type")
WHERE "is_deleted" = false AND "is_active" = true;