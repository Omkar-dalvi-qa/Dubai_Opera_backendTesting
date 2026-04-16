-- Drop optional users linkage from emaar_pass_auth (keep customer_id only)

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

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'emaar_pass_auth_user_id_idx'
  ) THEN
    EXECUTE 'DROP INDEX "emaar_pass_auth_user_id_idx"';
  END IF;
END $$;

ALTER TABLE "emaar_pass_auth" DROP COLUMN IF EXISTS "user_id";

