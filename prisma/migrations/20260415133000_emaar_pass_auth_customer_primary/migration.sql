-- Make customer_id the primary linkage for emaar_pass_auth

-- 1) Ensure customer_id is NOT NULL (fails if existing rows have null customer_id)
ALTER TABLE "emaar_pass_auth" ALTER COLUMN "customer_id" SET NOT NULL;

-- 2) user_id becomes optional
ALTER TABLE "emaar_pass_auth" ALTER COLUMN "user_id" DROP NOT NULL;

-- 3) Drop uniqueness on user_id (if present)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'emaar_pass_auth_user_id_key'
  ) THEN
    EXECUTE 'DROP INDEX "emaar_pass_auth_user_id_key"';
  END IF;
END $$;

-- 4) Update FK on user_id to SET NULL on delete (safer when user removed)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_type = 'FOREIGN KEY'
      AND table_name = 'emaar_pass_auth'
      AND constraint_name = 'emaar_pass_auth_user_id_fkey'
  ) THEN
    EXECUTE 'ALTER TABLE "emaar_pass_auth" DROP CONSTRAINT "emaar_pass_auth_user_id_fkey"';
  END IF;
END $$;

ALTER TABLE "emaar_pass_auth"
ADD CONSTRAINT "emaar_pass_auth_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

