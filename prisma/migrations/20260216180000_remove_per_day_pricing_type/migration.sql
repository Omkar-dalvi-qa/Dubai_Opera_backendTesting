-- Update any existing PER_DAY configs to PER_HOUR before removing enum value
UPDATE "private_session_config" SET "pricing_type" = 'PER_HOUR' WHERE "pricing_type" = 'PER_DAY';

-- Recreate enum without PER_DAY: alter column to text, drop type, create new type, alter back
ALTER TABLE "private_session_config" ALTER COLUMN "pricing_type" TYPE text;
DROP TYPE "pricing_type";
CREATE TYPE "pricing_type" AS ENUM ('PER_MINUTE', 'PER_HOUR', 'FIXED');
ALTER TABLE "private_session_config" ALTER COLUMN "pricing_type" TYPE "pricing_type" USING "pricing_type"::"pricing_type";
