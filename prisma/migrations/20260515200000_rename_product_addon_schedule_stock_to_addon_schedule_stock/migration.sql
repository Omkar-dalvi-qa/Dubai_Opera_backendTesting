-- Use Prisma model/table name `addon_schedule_stock` (was `product_addon_schedule_stock`).

DO $$
BEGIN
  IF to_regclass('public.product_addon_schedule_stock') IS NOT NULL
     AND to_regclass('public.addon_schedule_stock') IS NULL THEN
    ALTER TABLE public."product_addon_schedule_stock" RENAME TO "addon_schedule_stock";
  ELSIF to_regclass('public.product_addon_schedule_stock') IS NOT NULL
     AND to_regclass('public.addon_schedule_stock') IS NOT NULL THEN
    -- Incomplete or duplicate `addon_schedule_stock` from a partial migration: drop and rename legacy.
    DROP TABLE public."addon_schedule_stock";
    ALTER TABLE public."product_addon_schedule_stock" RENAME TO "addon_schedule_stock";
  END IF;
END $$;
