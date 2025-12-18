-- Add optional business_unit_id to print_format_builder
ALTER TABLE "print_format_builder"
ADD COLUMN "business_unit_id" TEXT NULL;

-- Optional: index to speed up lookups
CREATE INDEX IF NOT EXISTS "print_format_builder_business_unit_id_idx"
ON "print_format_builder"("business_unit_id");

