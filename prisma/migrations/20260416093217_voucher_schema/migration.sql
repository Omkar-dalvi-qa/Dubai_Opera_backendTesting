/*
  Voucher schema consolidation.

  Fixes Prisma-generated ordering issues:
  - Child tables (voucher_value_settings, etc.) must be dropped before BogoType / VoucherValueType
    are replaced, or DROP TYPE _old fails on dependencies.
  - voucher.bxgy_type / voucher.value_type may not exist on DBs migrated from init (they lived on
    voucher_value_settings); add and backfill before enum casts.
  - Do not re-add bxgy_type / value_type after enum migration (avoids duplicate column errors).
*/

-- ---------------------------------------------------------------------------
-- 1) Drop FKs so child tables can be removed
-- ---------------------------------------------------------------------------
ALTER TABLE "voucher_blackout_dates" DROP CONSTRAINT IF EXISTS "voucher_blackout_dates_voucher_id_fkey";
ALTER TABLE "voucher_usage_limit" DROP CONSTRAINT IF EXISTS "voucher_usage_limit_voucher_id_fkey";
ALTER TABLE "voucher_valid_days" DROP CONSTRAINT IF EXISTS "voucher_valid_days_voucher_id_fkey";
ALTER TABLE "voucher_value_settings" DROP CONSTRAINT IF EXISTS "voucher_value_settings_free_ticket_class_id_fkey";
ALTER TABLE "voucher_value_settings" DROP CONSTRAINT IF EXISTS "voucher_value_settings_free_ticket_type_id_fkey";
ALTER TABLE "voucher_value_settings" DROP CONSTRAINT IF EXISTS "voucher_value_settings_voucher_id_fkey";

-- ---------------------------------------------------------------------------
-- 2) Ensure voucher columns exist (init DB: bxgy_type/value_type only on voucher_value_settings)
-- ---------------------------------------------------------------------------
ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "value_type" "VoucherValueType";
ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "bxgy_type" "BogoType";
ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "buy_quantity" INTEGER;
ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "get_quantity" INTEGER;
ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "value" DECIMAL(10,2);
ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "max_discount_amount" DECIMAL(10,2);
ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "min_transaction_amount" DECIMAL(10,2);
ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "min_cart_items" INTEGER;
ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "max_redemptions" INTEGER;
ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "max_redemptions_per_user" INTEGER;
ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "max_redemptions_per_day" INTEGER;
ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "max_redemptions_per_week" INTEGER;
ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "max_redemptions_per_month" INTEGER;
ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "max_redemptions_per_year" INTEGER;

-- ---------------------------------------------------------------------------
-- 3) Denormalize first settings row per voucher (before dropping voucher_value_settings)
-- ---------------------------------------------------------------------------
DO $denorm$
BEGIN
  IF to_regclass('public.voucher_value_settings') IS NOT NULL THEN
    UPDATE "voucher" v
    SET
      "value_type" = s."value_type",
      "buy_quantity" = s."buy_quantity",
      "get_quantity" = s."get_quantity",
      "bxgy_type" = s."bogo_type",
      "value" = COALESCE(s."discount_amount", s."percent"),
      "max_discount_amount" = s."max_discount_amount",
      "min_transaction_amount" = s."min_transaction_amount"
    FROM (
      SELECT DISTINCT ON ("voucher_id")
        "voucher_id",
        "value_type",
        "buy_quantity",
        "get_quantity",
        "bogo_type",
        "discount_amount",
        "percent",
        "max_discount_amount",
        "min_transaction_amount"
      FROM "voucher_value_settings"
      ORDER BY "voucher_id", "id"
    ) s
    WHERE v."id" = s."voucher_id";
  END IF;
END
$denorm$;

-- ---------------------------------------------------------------------------
-- 4) Drop child tables (removes enum dependencies from voucher_value_settings)
-- ---------------------------------------------------------------------------
DROP TABLE IF EXISTS "voucher_blackout_dates";
DROP TABLE IF EXISTS "voucher_usage_limit";
DROP TABLE IF EXISTS "voucher_valid_days";
DROP TABLE IF EXISTS "voucher_value_settings";

-- ---------------------------------------------------------------------------
-- 5) BogoType
-- ---------------------------------------------------------------------------
CREATE TYPE "BogoType_new" AS ENUM ('AMOUNT', 'QUANTITY');
ALTER TABLE "voucher" ALTER COLUMN "bxgy_type" DROP DEFAULT;
ALTER TABLE "voucher"
  ALTER COLUMN "bxgy_type" TYPE "BogoType_new"
  USING (
    CASE
      WHEN "bxgy_type" IS NULL THEN NULL::"BogoType_new"
      WHEN "bxgy_type"::text IN ('AMOUNT', 'QUANTITY') THEN "bxgy_type"::text::"BogoType_new"
      ELSE 'AMOUNT'::"BogoType_new"
    END
  );
ALTER TYPE "BogoType" RENAME TO "BogoType_old";
ALTER TYPE "BogoType_new" RENAME TO "BogoType";
DROP TYPE "BogoType_old";

-- ---------------------------------------------------------------------------
-- 6) VoucherStatus
-- ---------------------------------------------------------------------------
CREATE TYPE "VoucherStatus_new" AS ENUM ('DRAFT', 'ACTIVE', 'INACTIVE', 'SUSPENDED', 'EXPIRED');
ALTER TABLE "voucher" ALTER COLUMN "voucher_status" DROP DEFAULT;
ALTER TABLE "voucher"
  ALTER COLUMN "voucher_status" TYPE "VoucherStatus_new"
  USING (
    CASE "voucher_status"::text
      WHEN 'REDEEMED' THEN 'EXPIRED'::"VoucherStatus_new"
      ELSE "voucher_status"::text::"VoucherStatus_new"
    END
  );
ALTER TYPE "VoucherStatus" RENAME TO "VoucherStatus_old";
ALTER TYPE "VoucherStatus_new" RENAME TO "VoucherStatus";
DROP TYPE "VoucherStatus_old";
ALTER TABLE "voucher" ALTER COLUMN "voucher_status" SET DEFAULT 'DRAFT'::"VoucherStatus";

-- ---------------------------------------------------------------------------
-- 7) VoucherType
-- ---------------------------------------------------------------------------
CREATE TYPE "VoucherType_new" AS ENUM ('AMOUNT', 'BXGY', 'BANK_OFFER');
ALTER TABLE "voucher"
  ALTER COLUMN "voucher_type" TYPE "VoucherType_new"
  USING (
    CASE "voucher_type"::text
      WHEN 'BANK_OFFER' THEN 'BANK_OFFER'::"VoucherType_new"
      WHEN 'BXGY' THEN 'BXGY'::"VoucherType_new"
      WHEN 'AMOUNT' THEN 'AMOUNT'::"VoucherType_new"
      ELSE 'AMOUNT'::"VoucherType_new"
    END
  );
ALTER TYPE "VoucherType" RENAME TO "VoucherType_old";
ALTER TYPE "VoucherType_new" RENAME TO "VoucherType";
DROP TYPE "VoucherType_old";

-- ---------------------------------------------------------------------------
-- 8) VoucherValueType
-- ---------------------------------------------------------------------------
CREATE TYPE "VoucherValueType_new" AS ENUM ('FIXED_AMOUNT', 'PERCENTAGE');
ALTER TABLE "voucher"
  ALTER COLUMN "value_type" TYPE "VoucherValueType_new"
  USING (
    CASE
      WHEN "value_type" IS NULL THEN NULL::"VoucherValueType_new"
      WHEN "value_type"::text IN ('FIXED_AMOUNT', 'PERCENTAGE') THEN "value_type"::text::"VoucherValueType_new"
      ELSE 'PERCENTAGE'::"VoucherValueType_new"
    END
  );
ALTER TYPE "VoucherValueType" RENAME TO "VoucherValueType_old";
ALTER TYPE "VoucherValueType_new" RENAME TO "VoucherValueType";
DROP TYPE "VoucherValueType_old";

-- ---------------------------------------------------------------------------
-- 9) Legacy voucher flags + list columns (align with Prisma schema)
-- ---------------------------------------------------------------------------
ALTER TABLE "voucher" DROP COLUMN IF EXISTS "bulk_id";
ALTER TABLE "voucher" DROP COLUMN IF EXISTS "is_bulk";
ALTER TABLE "voucher" DROP COLUMN IF EXISTS "is_sponsored";

ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "blackout_dates" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "voucher" ADD COLUMN IF NOT EXISTS "valid_days" "DayOfWeek"[] NOT NULL DEFAULT ARRAY[]::"DayOfWeek"[];

-- ---------------------------------------------------------------------------
-- 10) Enums only used by dropped voucher_value_settings
-- ---------------------------------------------------------------------------
DROP TYPE IF EXISTS "FreeTicketApplyTo";
DROP TYPE IF EXISTS "UsageType";
