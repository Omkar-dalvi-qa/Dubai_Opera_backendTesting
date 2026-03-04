-- Drop existing full unique constraint on expertise.slug
ALTER TABLE "expertise" DROP CONSTRAINT IF EXISTS "expertise_slug_key";

-- Create partial unique index for active non-deleted expertise records
CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_expertise_slug"
ON "expertise" ("slug")
WHERE "is_deleted" = false AND "is_active" = true;
