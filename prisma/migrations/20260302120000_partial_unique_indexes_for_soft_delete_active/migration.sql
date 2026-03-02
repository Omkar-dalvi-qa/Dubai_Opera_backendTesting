-- Drop previous print format partial index (migrated to generalized pattern)
DROP INDEX IF EXISTS "unique_active_print_format";

-- Drop existing full unique constraints (soft-delete based) so partial unique indexes can take over
ALTER TABLE "country" DROP CONSTRAINT IF EXISTS "country_code_is_deleted_key";
ALTER TABLE "languages" DROP CONSTRAINT IF EXISTS "languages_code_is_deleted_key";
ALTER TABLE "genders" DROP CONSTRAINT IF EXISTS "genders_organization_id_name_is_deleted_key";
ALTER TABLE "language_translations" DROP CONSTRAINT IF EXISTS "language_translations_language_id_key_is_deleted_key";
ALTER TABLE "user_expertise_mapper" DROP CONSTRAINT IF EXISTS "user_expertise_mapper_user_id_expertise_id_is_deleted_key";
ALTER TABLE "designation" DROP CONSTRAINT IF EXISTS "designation_organization_id_name_is_deleted_key";
ALTER TABLE "employment_type" DROP CONSTRAINT IF EXISTS "employment_type_organization_id_name_is_deleted_key";
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "username_organization_id_is_deleted";
ALTER TABLE "roles" DROP CONSTRAINT IF EXISTS "roles_name_organization_id_is_deleted_key";
ALTER TABLE "venue_capacity" DROP CONSTRAINT IF EXISTS "unique_venue_capacity";
ALTER TABLE "menus" DROP CONSTRAINT IF EXISTS "menus_path_is_deleted_key";
ALTER TABLE "role_menu_access" DROP CONSTRAINT IF EXISTS "role_menu_access_bussiness_unit_role_id_menu_id_is_deleted_key";
ALTER TABLE "tax_type" DROP CONSTRAINT IF EXISTS "tax_type_name_code_is_deleted_key";
ALTER TABLE "ticket_type" DROP CONSTRAINT IF EXISTS "ticket_type_name_organization_id_is_deleted_key";
ALTER TABLE "product_time_slot" DROP CONSTRAINT IF EXISTS "unique_product_time_slot";
ALTER TABLE "schedule_capacity_record" DROP CONSTRAINT IF EXISTS "unique_schedule_capacity_record_key";
ALTER TABLE "category" DROP CONSTRAINT IF EXISTS "category_slug_is_deleted_key";
ALTER TABLE "product_price" DROP CONSTRAINT IF EXISTS "product_price_product_id_sale_channel_id_is_deleted_key";
ALTER TABLE "course_pricing" DROP CONSTRAINT IF EXISTS "course_pricing_product_id_days_per_week_session_count_is_deleted_key";
ALTER TABLE "device" DROP CONSTRAINT IF EXISTS "device_manufacturer_model_is_deleted_key";
ALTER TABLE "distributor_setting" DROP CONSTRAINT IF EXISTS "uniq_distributor_bu_product_channel";
ALTER TABLE "app" DROP CONSTRAINT IF EXISTS "app_platform_is_deleted_key";

-- Create partial unique indexes for active + non-deleted records only
CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_country_code"
ON "country" ("code")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_languages_code"
ON "languages" ("code")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_genders_org_name"
ON "genders" ("organization_id", "name")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_language_translations_lang_key"
ON "language_translations" ("language_id", "key")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_user_expertise_user_expertise"
ON "user_expertise_mapper" ("user_id", "expertise_id")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_designation_org_name"
ON "designation" ("organization_id", "name")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_employment_type_org_name"
ON "employment_type" ("organization_id", "name")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_users_org_username"
ON "users" ("username", "organization_id")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_roles_org_name"
ON "roles" ("name", "organization_id")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_venue_capacity_scope_class"
ON "venue_capacity" ("venue_type", "business_unit_id", "location_id", "sub_location_id", "ticket_class_id")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_menus_path"
ON "menus" ("path")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_role_menu_access_role_menu"
ON "role_menu_access" ("bussiness_unit_role_id", "menu_id")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_tax_type_name_code"
ON "tax_type" ("name", "code")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_ticket_type_org_name"
ON "ticket_type" ("name", "organization_id")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_product_time_slot_product_slot"
ON "product_time_slot" ("product_id", "time_slot_range_id")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_schedule_capacity_record_key"
ON "schedule_capacity_record" ("business_unit_id", "product_id", "schedule_id", "ticket_class_id")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_category_slug"
ON "category" ("slug")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_product_price_product_channel"
ON "product_price" ("product_id", "sale_channel_id")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_course_pricing_product_freq"
ON "course_pricing" ("product_id", "days_per_week", "session_count")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_device_manufacturer_model"
ON "device" ("manufacturer", "model")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_distributor_setting_scope"
ON "distributor_setting" ("distributor_id", "business_unit_id", "product_id", "sale_channel_id")
WHERE "is_deleted" = false AND "is_active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_active_app_platform"
ON "app" ("platform")
WHERE "is_deleted" = false AND "is_active" = true;
