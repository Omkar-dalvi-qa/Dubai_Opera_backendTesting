-- CreateEnum
CREATE TYPE "SourceEnum" AS ENUM ('DIRECT', 'EXTERNAL');

-- CreateEnum
CREATE TYPE "DayOfWeek" AS ENUM ('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN');

-- CreateEnum
CREATE TYPE "ActionType" AS ENUM ('READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'EXPORT');

-- CreateEnum
CREATE TYPE "TransactionStatus" AS ENUM ('PENDING', 'PAID', 'REFUNDED', 'VOID');

-- CreateEnum
CREATE TYPE "SupportTicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'CLOSED', 'RESOLVED', 'ASSIGNED');

-- CreateEnum
CREATE TYPE "SupportTicketPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "LoyaltyPointType" AS ENUM ('EARN', 'REDEEM', 'ADJUST_ADD', 'ADJUST_DEDUCT', 'EXPIRED');

-- CreateEnum
CREATE TYPE "VenueType" AS ENUM ('BUSINESS_UNIT', 'LOCATION', 'SUB_LOCATION');

-- CreateEnum
CREATE TYPE "CapacityType" AS ENUM ('FIXED', 'FLEXIBLE');

-- CreateEnum
CREATE TYPE "TaxType" AS ENUM ('PERCENTAGE', 'FIXED');

-- CreateEnum
CREATE TYPE "product_type" AS ENUM ('SINGLE', 'BUNDLE');

-- CreateEnum
CREATE TYPE "product_status" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "addon_type" AS ENUM ('CHECKBOX', 'RADIO', 'DROPDOWN', 'TEXT', 'QUANTITY');

-- CreateEnum
CREATE TYPE "discount_type" AS ENUM ('NONE', 'PERCENT', 'FIXED');

-- CreateEnum
CREATE TYPE "access_rule_type" AS ENUM ('FIXED_DATE', 'DATE_RANGE', 'RELATIVE_DAYS', 'TIME_RANGE', 'USAGE_LIMIT');

-- CreateEnum
CREATE TYPE "pricing_rule_type" AS ENUM ('DATE_RANGE', 'FIXED_DATE', 'TIME_RANGE', 'DAYS', 'ALWAYS');

-- CreateEnum
CREATE TYPE "price_adjustment_type" AS ENUM ('FIXED', 'PERCENT');

-- CreateEnum
CREATE TYPE "WeekDay" AS ENUM ('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN');

-- CreateEnum
CREATE TYPE "reservation_status" AS ENUM ('ACTIVE', 'ON_HOLD', 'EXPIRED', 'CANCELLED', 'CONVERTED');

-- CreateEnum
CREATE TYPE "payment_status" AS ENUM ('INITIATED', 'PAID', 'REFUNDED', 'VOID');

-- CreateEnum
CREATE TYPE "VoucherType" AS ENUM ('FIXED_AMOUNT', 'PERCENTAGE', 'COMPLEMENTARY', 'BXGY', 'PROMOTIONAL', 'CORPORATE', 'SPONSORED', 'GIFT_CARD', 'BANK_OFFER', 'DISCOUNT');

-- CreateEnum
CREATE TYPE "VoucherValueType" AS ENUM ('FIXED_AMOUNT', 'PERCENTAGE', 'BXGY', 'COMPLEMENTARY');

-- CreateEnum
CREATE TYPE "VoucherStatus" AS ENUM ('DRAFT', 'ACTIVE', 'INACTIVE', 'SUSPENDED', 'EXPIRED', 'REDEEMED');

-- CreateEnum
CREATE TYPE "BogoType" AS ENUM ('SAME_TYPE', 'SAME_CLASS', 'ANY', 'SPECIFIC');

-- CreateEnum
CREATE TYPE "UsageType" AS ENUM ('SINGLE_USE', 'MULTI_USE', 'UNLIMITED');

-- CreateEnum
CREATE TYPE "RedemptionStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'CANCELLED', 'EXPIRED', 'REDEEMED');

-- CreateEnum
CREATE TYPE "FreeTicketApplyTo" AS ENUM ('LOWEST_PRICED', 'HIGHEST_PRICED', 'SPECIFIC_TYPE');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('CREATED', 'UPDATED', 'ACTIVATED', 'INACTIVATED', 'SUSPENDED', 'EXPIRED', 'REDEEMED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('PENDING', 'SCHEDULED', 'PARTIALLY_SENT', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "OfferBookingStatus" AS ENUM ('LOCKED', 'APPLIED', 'COMPLETED', 'FAILED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "BalanceType" AS ENUM ('OPENING', 'CLOSING');

-- CreateTable
CREATE TABLE "currency" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "currency_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "country" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "iso_code" TEXT,
    "currency_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "country_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "country_denomination" (
    "id" SERIAL NOT NULL,
    "country_id" INTEGER NOT NULL,
    "value" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "country_denomination_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "city" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "country_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "city_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "languages" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "is_translated" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "languages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "genders" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "genders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "language_translations" (
    "id" SERIAL NOT NULL,
    "language_id" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "language_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_tickets" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "SupportTicketStatus" NOT NULL DEFAULT 'OPEN',
    "priority" "SupportTicketPriority" NOT NULL DEFAULT 'LOW',
    "type" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_ticket_tags" (
    "id" SERIAL NOT NULL,
    "support_ticket_id" INTEGER NOT NULL,
    "tag" TEXT NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "support_ticket_tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_ticket_comments" (
    "id" SERIAL NOT NULL,
    "support_ticket_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "comment" TEXT NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "support_ticket_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_ticket_attachments" (
    "id" SERIAL NOT NULL,
    "support_ticket_id" INTEGER NOT NULL,
    "file_url" TEXT NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "support_ticket_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_ticket_assignments" (
    "id" SERIAL NOT NULL,
    "support_ticket_id" INTEGER NOT NULL,
    "assigned_user_id" INTEGER NOT NULL,
    "assigned_by" INTEGER,
    "is_auto_assigned" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "usersId" INTEGER,

    CONSTRAINT "support_ticket_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loyalty_member" (
    "id" SERIAL NOT NULL,
    "customer_id" INTEGER NOT NULL,
    "total_points" INTEGER NOT NULL DEFAULT 0,
    "tier_id" INTEGER,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loyalty_member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loyalty_tier" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "min_points" INTEGER NOT NULL,
    "max_points" INTEGER NOT NULL,
    "earn_multiplier" DECIMAL(65,30) NOT NULL DEFAULT 1.0,
    "redemption_cap" DECIMAL(65,30),
    "perks_json" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loyalty_tier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loyalty_earn_rule" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "min_spend_amount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "spend_per_point" DECIMAL(65,30) NOT NULL,
    "base_points" INTEGER NOT NULL,
    "is_first_time_only" BOOLEAN NOT NULL DEFAULT false,
    "tier_id" INTEGER,
    "valid_from" TIMESTAMP(3),
    "valid_until" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loyalty_earn_rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loyalty_redemption_rule" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "tier_id" INTEGER,
    "point_value_in_inr" DECIMAL(65,30) NOT NULL,
    "min_redeem_points" INTEGER,
    "max_redeem_points" INTEGER,
    "daily_cap_points" INTEGER,
    "weekly_cap_points" INTEGER,
    "monthly_cap_points" INTEGER,
    "yearly_cap_points" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loyalty_redemption_rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loyalty_point_ledger" (
    "id" SERIAL NOT NULL,
    "member_id" INTEGER NOT NULL,
    "transaction_id" INTEGER,
    "points" INTEGER NOT NULL,
    "type" "LoyaltyPointType" NOT NULL,
    "description" TEXT,
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loyalty_point_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loyalty_earn_rule_audit_log" (
    "id" SERIAL NOT NULL,
    "rule_id" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "changed_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loyalty_earn_rule_audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loyalty_redemption_rule_audit_log" (
    "id" SERIAL NOT NULL,
    "rule_id" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "changed_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loyalty_redemption_rule_audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loyalty_manual_adjustment" (
    "id" SERIAL NOT NULL,
    "member_id" INTEGER NOT NULL,
    "admin_id" INTEGER NOT NULL,
    "points" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loyalty_manual_adjustment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expertise" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "expertise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_expertise_mapper" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "expertise_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_temporary" BOOLEAN NOT NULL DEFAULT false,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_expertise_mapper_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "logo_url" TEXT,
    "logo_url_light" TEXT,
    "logo_url_dark" TEXT,
    "code" TEXT,
    "registration_number" TEXT,
    "date_format" TEXT,
    "phone_primary" TEXT,
    "email_primary" TEXT,
    "currency_id" INTEGER,
    "timezone_id" INTEGER,
    "country_id" INTEGER,
    "city_id" INTEGER,
    "address_line1" TEXT,
    "smtp_host" TEXT,
    "smtp_port" TEXT,
    "smtp_username" TEXT,
    "smtp_password" TEXT,
    "smtp_from_email" TEXT,
    "smtp_from_name" TEXT,
    "reservation_expire_duration_mins" INTEGER DEFAULT 10,
    "reservation_hold_duration_mins" INTEGER DEFAULT 30,
    "has_location" BOOLEAN NOT NULL DEFAULT false,
    "has_sublocation" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timezone" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "abbreviation" TEXT NOT NULL,
    "is_dst" BOOLEAN NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "timezone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "designation" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "designation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employment_type" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employment_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "token" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "token" TEXT NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "location_id" INTEGER,
    "sub_location_id" INTEGER,
    "country_id" INTEGER,
    "currency_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT,
    "mobile" TEXT,
    "first_name" TEXT,
    "last_name" TEXT,
    "password_hash" TEXT NOT NULL,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "is_pos_user" BOOLEAN NOT NULL DEFAULT false,
    "is_supervisor" BOOLEAN NOT NULL DEFAULT false,
    "meta" JSONB,
    "last_login" TIMESTAMP(3),
    "gender_id" INTEGER,
    "date_of_birth" TIMESTAMP(3),
    "date_of_joining" TIMESTAMP(3),
    "role_id" INTEGER NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "designation_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "employment_typeId" INTEGER,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_token" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "token" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "is_used" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "password_reset_token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_business_unit_map" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_business_unit_map_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_location_map" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "bu_map_id" INTEGER NOT NULL,
    "location_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_location_map_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_sub_location_map" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "loc_map_id" INTEGER NOT NULL,
    "sub_location_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_sub_location_map_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "organization_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "business_unit" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "logo_url" TEXT,
    "registration_number" TEXT,
    "phone_primary" TEXT,
    "phone_country_code" TEXT,
    "email_primary" TEXT,
    "country_id" INTEGER,
    "city_id" INTEGER,
    "address_line1" TEXT,
    "timezone_id" INTEGER,
    "capacity_type" "CapacityType" NOT NULL,
    "cumulative_capacity" INTEGER NOT NULL,
    "is_franchise" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "business_unit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venue_capacity" (
    "id" SERIAL NOT NULL,
    "venue_type" "VenueType" NOT NULL,
    "business_unit_id" INTEGER,
    "location_id" INTEGER,
    "sub_location_id" INTEGER,
    "ticket_class_id" INTEGER NOT NULL,
    "fixed_capacity" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "venue_capacity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "business_unit_role_mapper" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "role_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "business_unit_role_mapper_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_group" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "menu_group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menus" (
    "id" SERIAL NOT NULL,
    "menu_group_id" INTEGER NOT NULL,
    "path" TEXT NOT NULL,
    "label" TEXT,
    "icon" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "parent_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "menus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_menu_bookmark" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "menu_path" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_menu_bookmark_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_menu_access" (
    "id" SERIAL NOT NULL,
    "bussiness_unit_role_id" INTEGER,
    "menu_id" INTEGER NOT NULL,
    "is_allowed" BOOLEAN NOT NULL DEFAULT true,
    "can_read" BOOLEAN NOT NULL DEFAULT true,
    "can_create" BOOLEAN NOT NULL DEFAULT true,
    "can_update" BOOLEAN NOT NULL DEFAULT true,
    "can_delete" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "role_menu_access_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "location" (
    "id" SERIAL NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "code" TEXT,
    "registration_number" TEXT,
    "phone_primary" TEXT,
    "email_primary" TEXT,
    "country_id" INTEGER,
    "logo_url" TEXT,
    "address_line1" TEXT,
    "city_id" INTEGER,
    "timezone_id" INTEGER,
    "latitude" DECIMAL(65,30),
    "longitude" DECIMAL(65,30),
    "capacity_type" "CapacityType" NOT NULL,
    "cumulative_capacity" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sub_location" (
    "id" SERIAL NOT NULL,
    "location_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "code" TEXT,
    "registration_number" TEXT,
    "phone_primary" TEXT,
    "email_primary" TEXT,
    "capacity_type" "CapacityType" NOT NULL,
    "cumulative_capacity" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sub_location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tax_type" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "value" DECIMAL(65,30) NOT NULL,
    "type" "TaxType" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tax_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_tax_type" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "tax_type_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_tax_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "business_unit_tax_type" (
    "id" SERIAL NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "tax_type_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "business_unit_tax_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "location_tax_type" (
    "id" SERIAL NOT NULL,
    "location_id" INTEGER NOT NULL,
    "tax_type_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "location_tax_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sub_location_tax_type" (
    "id" SERIAL NOT NULL,
    "sub_location_id" INTEGER NOT NULL,
    "tax_type_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sub_location_tax_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "time_slot_range" (
    "id" SERIAL NOT NULL,
    "start_time" TIMESTAMP(3) NOT NULL,
    "end_time" TIMESTAMP(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "time_slot_range_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "time_slot_distribution_mapper" (
    "id" SERIAL NOT NULL,
    "time_slot_range_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "location_id" INTEGER,
    "sub_location_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "time_slot_distribution_mapper_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "entity" TEXT,
    "entity_id" TEXT,
    "ip_address" TEXT,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_class" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ticket_class_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_type" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "image_url" TEXT,
    "valid_from" TIMESTAMP(3),
    "refundable" BOOLEAN NOT NULL DEFAULT false,
    "transferable" BOOLEAN NOT NULL DEFAULT false,
    "allow_reschedule" BOOLEAN NOT NULL DEFAULT false,
    "rules_json" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ticket_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_card" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "color" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "price_card_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_card_class" (
    "id" SERIAL NOT NULL,
    "price_card_id" INTEGER NOT NULL,
    "ticket_class_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "price_card_class_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_card_ticket_types" (
    "id" SERIAL NOT NULL,
    "price_card_class_id" INTEGER NOT NULL,
    "ticket_type_id" INTEGER NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "price_card_ticket_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_time_slot" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "time_slot_range_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_time_slot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schedule" (
    "id" SERIAL NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "sale_channel_id" INTEGER,
    "product_id" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "days_of_week" TEXT NOT NULL,
    "time_slots" INTEGER NOT NULL,
    "pricing_rule_id" INTEGER,
    "price_card_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "schedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schedule_price_override" (
    "id" SERIAL NOT NULL,
    "schedule_id" INTEGER NOT NULL,
    "price_card_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "schedule_price_override_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schedule_capacity_record" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "product_id" INTEGER NOT NULL,
    "schedule_id" INTEGER NOT NULL,
    "ticket_class_id" INTEGER NOT NULL,
    "remaining_capacity" INTEGER NOT NULL,
    "reserved_capacity" INTEGER NOT NULL,
    "sold_capacity" INTEGER NOT NULL,
    "total_capacity" INTEGER NOT NULL,
    "is_flexible" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "schedule_capacity_record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "category" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_category" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "category_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product" (
    "id" SERIAL NOT NULL,
    "product_type" "product_type" NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "short_description" TEXT,
    "base_price_card_id" INTEGER,
    "is_tax_inclusive" BOOLEAN NOT NULL DEFAULT true,
    "status" "product_status" NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "business_unit_id" INTEGER,
    "location_id" INTEGER,
    "sub_location_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "organization_id" INTEGER NOT NULL,

    CONSTRAINT "product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_image" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "image_url" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "product_image_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attribute" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attribute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attribute_value" (
    "id" SERIAL NOT NULL,
    "attribute_id" INTEGER NOT NULL,
    "value" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "attribute_value_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_attribute_value" (
    "product_id" INTEGER NOT NULL,
    "attribute_id" INTEGER NOT NULL,
    "additionalPrice" DECIMAL(10,2),

    CONSTRAINT "product_attribute_value_pkey" PRIMARY KEY ("product_id","attribute_id")
);

-- CreateTable
CREATE TABLE "addon" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" "addon_type" NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "image_url" TEXT,
    "price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "addon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_addon" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "addon_id" INTEGER NOT NULL,

    CONSTRAINT "product_addon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_distribution_channel" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "location_id" INTEGER,
    "sub_location_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_distribution_channel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bundle" (
    "id" SERIAL NOT NULL,
    "parent_product_id" INTEGER NOT NULL,
    "child_product_id" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "isMandatory" BOOLEAN NOT NULL DEFAULT true,
    "discountType" "discount_type" NOT NULL DEFAULT 'NONE',
    "discountValue" DECIMAL(10,2),

    CONSTRAINT "bundle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_price" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "price_card_id" INTEGER,
    "sale_channel_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_price_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wp_product_access_rules" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "ruleType" "access_rule_type" NOT NULL,
    "validFrom" TIMESTAMP(3),
    "validTo" TIMESTAMP(3),
    "valid_days_from_issue" INTEGER,
    "time_slot_range_id" INTEGER,
    "maxDailyUses" INTEGER,
    "maxTotalUses" INTEGER,
    "maxHourlyUses" INTEGER,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "isBlockingRule" BOOLEAN NOT NULL DEFAULT false,
    "isStackable" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wp_product_access_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wp_product_access_date_overrides" (
    "id" SERIAL NOT NULL,
    "access_rule_id" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "maxDailyUsesOverride" INTEGER,
    "isBlocked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "wp_product_access_date_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wp_product_redemptions" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "product_id" INTEGER NOT NULL,
    "access_rule_id" INTEGER NOT NULL,
    "redeemedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wp_product_redemptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wp_product_pricing_rules" (
    "id" SERIAL NOT NULL,
    "name" TEXT,
    "description" TEXT,
    "ruleType" "pricing_rule_type" NOT NULL,
    "price_card_id" INTEGER,
    "business_unit_id" INTEGER,
    "validFrom" TIMESTAMP(3),
    "validTo" TIMESTAMP(3),
    "time_slot_range_id" INTEGER,
    "sale_channel_id" INTEGER,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "isStackable" BOOLEAN NOT NULL DEFAULT false,
    "isBlocking" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wp_product_pricing_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wp_product_pricing_rule_products" (
    "id" SERIAL NOT NULL,
    "pricing_rule_id" INTEGER NOT NULL,
    "product_id" INTEGER NOT NULL,
    "time_slot_range_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wp_product_pricing_rule_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wp_product_pricing_rule_dates" (
    "id" SERIAL NOT NULL,
    "pricing_rule_id" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wp_product_pricing_rule_dates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wp_product_pricing_rule_weekdays" (
    "id" SERIAL NOT NULL,
    "pricing_rule_id" INTEGER NOT NULL,
    "dayOfWeek" "WeekDay" NOT NULL,

    CONSTRAINT "wp_product_pricing_rule_weekdays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "zip" TEXT,
    "country" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reservation" (
    "id" SERIAL NOT NULL,
    "terminal_id" INTEGER,
    "user_id" INTEGER,
    "customer_name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "status" "reservation_status" NOT NULL DEFAULT 'ACTIVE',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "hold_count" INTEGER NOT NULL DEFAULT 0,
    "discount_type" "discount_type" NOT NULL DEFAULT 'NONE',
    "discount_code" TEXT,
    "addon_amount" DECIMAL(10,2),
    "sub_total" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "tax_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "discount_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "grand_total" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "source" "SourceEnum" NOT NULL DEFAULT 'DIRECT',
    "external_distributor_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reservation_item" (
    "id" SERIAL NOT NULL,
    "reservation_id" INTEGER NOT NULL,
    "schedule_id" INTEGER NOT NULL,
    "product_id" INTEGER NOT NULL,
    "ticket_class_id" INTEGER NOT NULL,
    "ticket_type_id" INTEGER NOT NULL,
    "is_tax_exclusive" BOOLEAN NOT NULL DEFAULT false,
    "quantity" INTEGER NOT NULL,
    "unit_price" DECIMAL(10,2) NOT NULL,
    "addon_amount" DECIMAL(10,2),
    "tax_amount" DECIMAL(10,2),
    "total_price" DECIMAL(10,2),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reservation_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reservation_item_tax" (
    "id" SERIAL NOT NULL,
    "reservation_id" INTEGER NOT NULL,
    "reservation_item_id" INTEGER NOT NULL,
    "tax_type_id" INTEGER,
    "tax_nature" "TaxType",
    "tax_value" DECIMAL(10,2),
    "tax_amount" DECIMAL(10,2),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reservation_item_tax_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reservation_item_addons" (
    "id" SERIAL NOT NULL,
    "reservation_id" INTEGER NOT NULL,
    "reservation_item_id" INTEGER NOT NULL,
    "product_id" INTEGER NOT NULL,
    "addon_id" INTEGER NOT NULL,
    "unit_price" DECIMAL(10,2),
    "quantity" INTEGER NOT NULL,
    "total_price" DECIMAL(10,2),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reservation_item_addons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "print_format_builder" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "html_content" TEXT,
    "pdf_content" TEXT,
    "sdk_content" TEXT,
    "elements" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "print_format_builder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_mode" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_mode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transaction_master" (
    "id" SERIAL NOT NULL,
    "reservation_id" INTEGER,
    "user_id" INTEGER NOT NULL,
    "customer_id" INTEGER,
    "payment_mode_id" INTEGER NOT NULL,
    "terminal_id" INTEGER,
    "payment_status" "payment_status" NOT NULL DEFAULT 'INITIATED',
    "currency_id" INTEGER,
    "sub_total" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "tax_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "discount_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "grand_total" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "payment_date" TIMESTAMP(3) NOT NULL,
    "payment_notes" TEXT,
    "meta" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transaction_master_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transaction_payment" (
    "id" SERIAL NOT NULL,
    "transaction_id" INTEGER NOT NULL,
    "payment_mode_id" INTEGER,
    "reference_number" TEXT,
    "gateway_name" TEXT,
    "gateway_transaction_id" TEXT,
    "amount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "currency_id" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'INITIATED',
    "response_code" TEXT,
    "response_message" TEXT,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transaction_payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_gateway_log" (
    "id" SERIAL NOT NULL,
    "transaction_id" INTEGER NOT NULL,
    "payment_id" INTEGER,
    "request_type" TEXT,
    "request_payload" JSONB,
    "response_payload" JSONB,
    "response_code" TEXT,
    "response_message" TEXT,
    "status" TEXT,
    "logged_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_gateway_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket" (
    "id" SERIAL NOT NULL,
    "transaction_id" INTEGER NOT NULL,
    "schedule_id" INTEGER NOT NULL,
    "sub_location_id" INTEGER,
    "serial_number" TEXT NOT NULL,
    "qr_code" TEXT,
    "issue_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valid_from" TIMESTAMP(3),
    "valid_until" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'ISSUED',
    "remarks" TEXT,
    "meta" JSONB,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ticket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_definition" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER,
    "business_unit_id" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "media_type" TEXT NOT NULL,
    "visual_id_code" TEXT,
    "access_code_start" INTEGER,
    "access_code_end" INTEGER,
    "node_number" INTEGER,
    "company_code" TEXT,
    "sequence_start" INTEGER DEFAULT 11,
    "quantity" INTEGER,
    "plu" TEXT,
    "serial_prefix" TEXT,
    "remarks" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "media_definition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "access_code" (
    "id" SERIAL NOT NULL,
    "media_id" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "use_type" TEXT NOT NULL DEFAULT 'SINGLE',
    "max_uses" INTEGER,
    "used_count" INTEGER DEFAULT 0,
    "reentry_allowed" BOOLEAN NOT NULL DEFAULT false,
    "valid_from" TIMESTAMP(3),
    "valid_until" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "associated_ticket" TEXT,
    "ticket_id" INTEGER,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "access_code_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "access_calendar" (
    "id" SERIAL NOT NULL,
    "access_code_id" INTEGER NOT NULL,
    "event_rule_id" INTEGER,
    "valid_from_date" TIMESTAMP(3),
    "valid_until_date" TIMESTAMP(3),
    "days_of_week" JSONB,
    "daily_from_time" TEXT,
    "daily_thru_time" TEXT,
    "relative_to_event" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "access_calendar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_rule" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "event_id" TEXT,
    "valid_hours_before" INTEGER,
    "valid_hours_after" INTEGER,
    "applicable_days" JSONB,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "terminal" (
    "id" SERIAL NOT NULL,
    "sub_location_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "terminal_type" TEXT,
    "ip_address" TEXT,
    "mac_address" TEXT,
    "serial_number" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "last_sync_at" TIMESTAMP(3),
    "api_key" TEXT,
    "configuration" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "terminal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_type" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "device_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device" (
    "id" SERIAL NOT NULL,
    "name" TEXT,
    "code" TEXT NOT NULL,
    "device_type_id" INTEGER NOT NULL,
    "vendor" TEXT,
    "model_number" TEXT,
    "supports_print" BOOLEAN NOT NULL DEFAULT false,
    "supports_scan" BOOLEAN NOT NULL DEFAULT false,
    "paper_width_mm" INTEGER DEFAULT 80,
    "dpi" INTEGER DEFAULT 203,
    "color_supported" BOOLEAN DEFAULT false,
    "scan_mode" TEXT,
    "max_scan_dpi" INTEGER,
    "scan_color" BOOLEAN DEFAULT false,
    "config" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "terminal_devices" (
    "id" SERIAL NOT NULL,
    "terminal_id" INTEGER NOT NULL,
    "device_type_id" INTEGER NOT NULL,
    "device_id" INTEGER NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "terminal_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "print_template" (
    "id" SERIAL NOT NULL,
    "template_type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "device_type" TEXT NOT NULL,
    "printer_device_id" TEXT,
    "paper_size" TEXT,
    "orientation" TEXT,
    "design_json" JSONB,
    "preview_image" TEXT,
    "created_by" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "print_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "print_layout_element" (
    "id" SERIAL NOT NULL,
    "template_id" INTEGER NOT NULL,
    "element_type" TEXT NOT NULL,
    "x_position" DOUBLE PRECISION,
    "y_position" DOUBLE PRECISION,
    "width" DOUBLE PRECISION,
    "height" DOUBLE PRECISION,
    "font_size" INTEGER,
    "alignment" TEXT,
    "binding_field" TEXT,
    "format_rule" TEXT,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "print_layout_element_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "print_job" (
    "id" SERIAL NOT NULL,
    "transaction_id" INTEGER,
    "ticket_id" INTEGER,
    "printer_device_id" INTEGER,
    "template_id" INTEGER,
    "terminal_id" INTEGER,
    "document_type" TEXT NOT NULL,
    "copies" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "printed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "error_message" TEXT,
    "payload_snapshot" JSONB,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "print_job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "barcode_scan_link" (
    "id" SERIAL NOT NULL,
    "barcode_value" TEXT NOT NULL,
    "ticket_id" INTEGER,
    "transaction_id" INTEGER,
    "scanned_device" TEXT,
    "scanned_by" TEXT,
    "scanned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'LINKED',

    CONSTRAINT "barcode_scan_link_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_channel" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sale_channel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "distributor" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT,
    "contact_name" TEXT,
    "contact_email" TEXT,
    "contact_phone" TEXT,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "organization_id" INTEGER,

    CONSTRAINT "distributor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "distributor_setting" (
    "id" SERIAL NOT NULL,
    "distributor_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "product_id" INTEGER NOT NULL,
    "sale_channel_id" INTEGER NOT NULL,
    "api_key" TEXT NOT NULL,
    "api_secret" TEXT NOT NULL,
    "start_date" TIMESTAMP(3),
    "end_date" TIMESTAMP(3),
    "settings" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "distributor_setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bank" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "logo_url" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bank_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bank_bin_ranges" (
    "id" SERIAL NOT NULL,
    "bank_id" INTEGER NOT NULL,
    "bin_start" TEXT NOT NULL,
    "bin_end" TEXT,
    "card_type" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bank_bin_ranges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "card_networks" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "logo_url" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "card_networks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bank_card_networks" (
    "id" SERIAL NOT NULL,
    "bank_id" INTEGER NOT NULL,
    "card_network_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bank_card_networks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "voucher_type" "VoucherType" NOT NULL,
    "voucher_status" "VoucherStatus" NOT NULL DEFAULT 'DRAFT',
    "is_sponsored" BOOLEAN NOT NULL DEFAULT false,
    "is_bulk" BOOLEAN NOT NULL DEFAULT false,
    "bulk_id" TEXT,
    "valid_from" TIMESTAMP(3) NOT NULL,
    "valid_until" TIMESTAMP(3) NOT NULL,
    "time_start" TIMESTAMP(3),
    "time_end" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_value_settings" (
    "id" SERIAL NOT NULL,
    "voucher_id" INTEGER NOT NULL,
    "value_type" "VoucherValueType",
    "discount_amount" DECIMAL(10,2),
    "min_transaction_amount" DECIMAL(10,2),
    "percent" DECIMAL(5,2),
    "max_discount_amount" DECIMAL(10,2),
    "ticket_quantity" INTEGER,
    "max_free_tickets_txn" INTEGER,
    "free_ticket_type_id" INTEGER,
    "free_ticket_class_id" INTEGER,
    "applies_to" "FreeTicketApplyTo",
    "buy_quantity" INTEGER,
    "get_quantity" INTEGER,
    "max_free_tickets" INTEGER,
    "bogo_type" "BogoType",
    "custom_discount_percent" DOUBLE PRECISION,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_value_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_applicability_scope" (
    "id" SERIAL NOT NULL,
    "voucher_id" INTEGER NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "sale_channel_id" INTEGER,
    "product_id" INTEGER,
    "ticket_type_id" INTEGER,
    "ticket_class_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_applicability_scope_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_usage_limit" (
    "id" SERIAL NOT NULL,
    "voucher_id" INTEGER NOT NULL,
    "max_redemptions" INTEGER,
    "max_redemptions_per_user" INTEGER,
    "max_redemptions_per_day" INTEGER,
    "max_redemptions_per_week" INTEGER,
    "max_redemptions_per_month" INTEGER,
    "max_redemptions_per_year" INTEGER,
    "min_amount_per_redemption" DECIMAL(10,2),
    "min_tickets_per_redemption" INTEGER,
    "allow_partial_redemption" BOOLEAN NOT NULL DEFAULT false,
    "combinable_with_offers" BOOLEAN NOT NULL DEFAULT false,
    "combinable_with_bank_offers" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_usage_limit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_bank_offer" (
    "id" SERIAL NOT NULL,
    "voucher_id" INTEGER NOT NULL,
    "bank_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_bank_offer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_bank_offer_bin_range" (
    "id" SERIAL NOT NULL,
    "voucher_bank_offer_id" INTEGER NOT NULL,
    "bin_range_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_bank_offer_bin_range_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_bank_offer_card_network" (
    "id" SERIAL NOT NULL,
    "voucher_bank_offer_id" INTEGER NOT NULL,
    "card_network_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_bank_offer_card_network_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_valid_days" (
    "id" SERIAL NOT NULL,
    "voucher_id" INTEGER NOT NULL,
    "day" "DayOfWeek" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_valid_days_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_blackout_dates" (
    "id" SERIAL NOT NULL,
    "voucher_id" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_blackout_dates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_sponsors" (
    "id" SERIAL NOT NULL,
    "voucher_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "logo_url" TEXT,
    "contact_person" TEXT,
    "contact_number" TEXT,
    "contact_email" TEXT,
    "type" TEXT,
    "sponsor_contribution" DECIMAL(65,30),
    "invoice_number" TEXT,
    "remarks" TEXT,
    "terms_conditions" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_sponsors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_redemption" (
    "id" SERIAL NOT NULL,
    "voucher_id" INTEGER NOT NULL,
    "sale_channel_id" INTEGER NOT NULL,
    "transaction_id" TEXT,
    "customer_id" INTEGER,
    "phone_number" TEXT,
    "email" TEXT,
    "redeemed_amount" DECIMAL(65,30),
    "redeemed_quantity" INTEGER,
    "status" "RedemptionStatus" NOT NULL,
    "failure_reason" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_redemption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_audit_log" (
    "id" SERIAL NOT NULL,
    "voucher_id" INTEGER NOT NULL,
    "action" "AuditAction" NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "changed_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_notification" (
    "id" SERIAL NOT NULL,
    "voucher_id" INTEGER NOT NULL,
    "send_email" BOOLEAN NOT NULL DEFAULT false,
    "send_sms" BOOLEAN NOT NULL DEFAULT false,
    "email_template_id" TEXT,
    "sms_template_id" TEXT,
    "schedule_at" TIMESTAMP(3),
    "status" "NotificationStatus" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_notification_recipients" (
    "id" SERIAL NOT NULL,
    "voucher_id" INTEGER NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "customer_id" INTEGER,

    CONSTRAINT "voucher_notification_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offers_log" (
    "id" SERIAL NOT NULL,
    "reservation_id" INTEGER NOT NULL,
    "voucher_id" INTEGER NOT NULL,
    "product_id" INTEGER,
    "customer_name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "pos_user_id" INTEGER NOT NULL,
    "pos_user_name" TEXT,
    "offer_code" TEXT NOT NULL,
    "offer_name" TEXT NOT NULL,
    "value_type" TEXT,
    "discount_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "booking_status" "OfferBookingStatus" NOT NULL DEFAULT 'LOCKED',
    "metadata" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "offers_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_log" (
    "id" SERIAL NOT NULL,
    "organization_id" TEXT,
    "business_unit_id" TEXT,
    "to_email" TEXT NOT NULL,
    "to_name" TEXT,
    "subject" TEXT NOT NULL,
    "body_html" TEXT,
    "body_text" TEXT,
    "from_email" TEXT,
    "from_name" TEXT,
    "reply_to" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "provider" TEXT,
    "provider_message_id" TEXT,
    "error_message" TEXT,
    "sent_at" TIMESTAMP(3),
    "opened_at" TIMESTAMP(3),
    "clicked_at" TIMESTAMP(3),
    "bounced_at" TIMESTAMP(3),
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sms_log" (
    "id" SERIAL NOT NULL,
    "organization_id" TEXT,
    "business_unit_id" TEXT,
    "to_phone" TEXT NOT NULL,
    "to_name" TEXT,
    "message" TEXT NOT NULL,
    "from_phone" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "provider" TEXT,
    "provider_message_id" TEXT,
    "error_message" TEXT,
    "sent_at" TIMESTAMP(3),
    "delivered_at" TIMESTAMP(3),
    "failed_at" TIMESTAMP(3),
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sms_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pos_session" (
    "id" SERIAL NOT NULL,
    "organization_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "business_unit_id" INTEGER,
    "location_id" INTEGER,
    "sub_location_id" INTEGER,
    "start_time" TIMESTAMP(3) NOT NULL,
    "end_time" TIMESTAMP(3),
    "opening_balance_total" DECIMAL(10,2),
    "closing_balance_total" DECIMAL(10,2),
    "system_calculated_total" DECIMAL(10,2),
    "total_difference" DECIMAL(10,2),
    "total_difference_reason" TEXT,
    "session_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pos_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pos_session_balance" (
    "id" SERIAL NOT NULL,
    "balance_type" "BalanceType" NOT NULL,
    "pos_session_id" INTEGER NOT NULL,
    "denomination_value" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "total_amount" DECIMAL(10,2),
    "currency_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pos_session_balance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_attribute_valueToproduct" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_attribute_valueToproduct_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "currency_code_key" ON "currency"("code");

-- CreateIndex
CREATE UNIQUE INDEX "country_code_is_deleted_key" ON "country"("code", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "languages_code_key" ON "languages"("code");

-- CreateIndex
CREATE UNIQUE INDEX "languages_code_is_deleted_key" ON "languages"("code", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "genders_code_key" ON "genders"("code");

-- CreateIndex
CREATE UNIQUE INDEX "genders_name_is_deleted_key" ON "genders"("name", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "language_translations_language_id_key_is_deleted_key" ON "language_translations"("language_id", "key", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "loyalty_member_customer_id_key" ON "loyalty_member"("customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "loyalty_tier_name_key" ON "loyalty_tier"("name");

-- CreateIndex
CREATE INDEX "loyalty_earn_rule_audit_log_rule_id_idx" ON "loyalty_earn_rule_audit_log"("rule_id");

-- CreateIndex
CREATE INDEX "loyalty_earn_rule_audit_log_created_at_idx" ON "loyalty_earn_rule_audit_log"("created_at");

-- CreateIndex
CREATE INDEX "loyalty_redemption_rule_audit_log_rule_id_idx" ON "loyalty_redemption_rule_audit_log"("rule_id");

-- CreateIndex
CREATE INDEX "loyalty_redemption_rule_audit_log_created_at_idx" ON "loyalty_redemption_rule_audit_log"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "expertise_slug_key" ON "expertise"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "user_expertise_mapper_user_id_expertise_id_is_deleted_key" ON "user_expertise_mapper"("user_id", "expertise_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "organization_code_key" ON "organization"("code");

-- CreateIndex
CREATE UNIQUE INDEX "timezone_name_key" ON "timezone"("name");

-- CreateIndex
CREATE UNIQUE INDEX "designation_organization_id_name_is_deleted_key" ON "designation"("organization_id", "name", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "employment_type_organization_id_name_is_deleted_key" ON "employment_type"("organization_id", "name", "is_deleted");

-- CreateIndex
CREATE INDEX "token_token_idx" ON "token"("token");

-- CreateIndex
CREATE INDEX "token_user_id_idx" ON "token"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_organization_id_is_deleted_key" ON "users"("username", "organization_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_token_token_key" ON "password_reset_token"("token");

-- CreateIndex
CREATE INDEX "password_reset_token_token_idx" ON "password_reset_token"("token");

-- CreateIndex
CREATE INDEX "password_reset_token_user_id_idx" ON "password_reset_token"("user_id");

-- CreateIndex
CREATE INDEX "password_reset_token_expires_at_idx" ON "password_reset_token"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "user_business_unit_map_user_id_organization_id_business_uni_key" ON "user_business_unit_map"("user_id", "organization_id", "business_unit_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_location_map_user_id_bu_map_id_location_id_key" ON "user_location_map"("user_id", "bu_map_id", "location_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_sub_location_map_user_id_loc_map_id_sub_location_id_key" ON "user_sub_location_map"("user_id", "loc_map_id", "sub_location_id");

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_organization_id_is_deleted_key" ON "roles"("name", "organization_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "venue_capacity_venue_type_business_unit_id_location_id_sub__key" ON "venue_capacity"("venue_type", "business_unit_id", "location_id", "sub_location_id", "ticket_class_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "business_unit_role_mapper_business_unit_id_organization_id__key" ON "business_unit_role_mapper"("business_unit_id", "organization_id", "role_id");

-- CreateIndex
CREATE UNIQUE INDEX "menus_path_is_deleted_key" ON "menus"("path", "is_deleted");

-- CreateIndex
CREATE INDEX "user_menu_bookmark_user_id_idx" ON "user_menu_bookmark"("user_id");

-- CreateIndex
CREATE INDEX "user_menu_bookmark_user_id_sort_order_idx" ON "user_menu_bookmark"("user_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "user_menu_bookmark_user_id_menu_path_key" ON "user_menu_bookmark"("user_id", "menu_path");

-- CreateIndex
CREATE UNIQUE INDEX "role_menu_access_bussiness_unit_role_id_menu_id_is_deleted_key" ON "role_menu_access"("bussiness_unit_role_id", "menu_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "tax_type_name_code_is_deleted_key" ON "tax_type"("name", "code", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_class_name_organization_id_is_deleted_key" ON "ticket_class"("name", "organization_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_type_name_organization_id_is_deleted_key" ON "ticket_type"("name", "organization_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "product_time_slot_product_id_time_slot_range_id_is_deleted_key" ON "product_time_slot"("product_id", "time_slot_range_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "schedule_capacity_record_business_unit_id_product_id_schedu_key" ON "schedule_capacity_record"("business_unit_id", "product_id", "schedule_id", "ticket_class_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "category_slug_is_deleted_key" ON "category"("slug", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "product_category_product_id_category_id_key" ON "product_category"("product_id", "category_id");

-- CreateIndex
CREATE UNIQUE INDEX "product_sku_key" ON "product"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "attribute_slug_key" ON "attribute"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "product_addon_product_id_addon_id_key" ON "product_addon"("product_id", "addon_id");

-- CreateIndex
CREATE UNIQUE INDEX "product_price_product_id_sale_channel_id_is_deleted_key" ON "product_price"("product_id", "sale_channel_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "wp_product_pricing_rule_products_pricing_rule_id_product_id_key" ON "wp_product_pricing_rule_products"("pricing_rule_id", "product_id");

-- CreateIndex
CREATE UNIQUE INDEX "reservation_item_reservation_id_schedule_id_product_id_tick_key" ON "reservation_item"("reservation_id", "schedule_id", "product_id", "ticket_class_id", "ticket_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "reservation_item_tax_reservation_item_id_tax_type_id_key" ON "reservation_item_tax"("reservation_item_id", "tax_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "reservation_item_addons_reservation_item_id_addon_id_key" ON "reservation_item_addons"("reservation_item_id", "addon_id");

-- CreateIndex
CREATE INDEX "print_format_builder_organization_id_idx" ON "print_format_builder"("organization_id");

-- CreateIndex
CREATE INDEX "print_format_builder_name_idx" ON "print_format_builder"("name");

-- CreateIndex
CREATE INDEX "print_format_builder_business_unit_id_idx" ON "print_format_builder"("business_unit_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_mode_code_key" ON "payment_mode"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_serial_number_key" ON "ticket"("serial_number");

-- CreateIndex
CREATE INDEX "media_definition_organization_id_idx" ON "media_definition"("organization_id");

-- CreateIndex
CREATE INDEX "media_definition_business_unit_id_idx" ON "media_definition"("business_unit_id");

-- CreateIndex
CREATE INDEX "media_definition_media_type_idx" ON "media_definition"("media_type");

-- CreateIndex
CREATE UNIQUE INDEX "access_code_code_key" ON "access_code"("code");

-- CreateIndex
CREATE INDEX "access_code_code_idx" ON "access_code"("code");

-- CreateIndex
CREATE INDEX "access_code_media_id_idx" ON "access_code"("media_id");

-- CreateIndex
CREATE INDEX "access_code_status_idx" ON "access_code"("status");

-- CreateIndex
CREATE INDEX "access_code_ticket_id_idx" ON "access_code"("ticket_id");

-- CreateIndex
CREATE UNIQUE INDEX "terminal_code_key" ON "terminal"("code");

-- CreateIndex
CREATE UNIQUE INDEX "terminal_serial_number_key" ON "terminal"("serial_number");

-- CreateIndex
CREATE UNIQUE INDEX "terminal_api_key_key" ON "terminal"("api_key");

-- CreateIndex
CREATE INDEX "terminal_sub_location_id_idx" ON "terminal"("sub_location_id");

-- CreateIndex
CREATE INDEX "terminal_code_idx" ON "terminal"("code");

-- CreateIndex
CREATE INDEX "terminal_status_idx" ON "terminal"("status");

-- CreateIndex
CREATE UNIQUE INDEX "device_type_code_key" ON "device_type"("code");

-- CreateIndex
CREATE UNIQUE INDEX "device_type_name_is_deleted_key" ON "device_type"("name", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "device_code_key" ON "device"("code");

-- CreateIndex
CREATE INDEX "terminal_devices_terminal_id_idx" ON "terminal_devices"("terminal_id");

-- CreateIndex
CREATE UNIQUE INDEX "barcode_scan_link_barcode_value_key" ON "barcode_scan_link"("barcode_value");

-- CreateIndex
CREATE UNIQUE INDEX "sale_channel_code_key" ON "sale_channel"("code");

-- CreateIndex
CREATE INDEX "distributor_setting_business_unit_id_idx" ON "distributor_setting"("business_unit_id");

-- CreateIndex
CREATE INDEX "distributor_setting_product_id_idx" ON "distributor_setting"("product_id");

-- CreateIndex
CREATE INDEX "distributor_setting_sale_channel_id_idx" ON "distributor_setting"("sale_channel_id");

-- CreateIndex
CREATE UNIQUE INDEX "distributor_setting_distributor_id_business_unit_id_product_key" ON "distributor_setting"("distributor_id", "business_unit_id", "product_id", "sale_channel_id", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "bank_name_key" ON "bank"("name");

-- CreateIndex
CREATE UNIQUE INDEX "bank_code_key" ON "bank"("code");

-- CreateIndex
CREATE UNIQUE INDEX "card_networks_name_key" ON "card_networks"("name");

-- CreateIndex
CREATE UNIQUE INDEX "card_networks_code_key" ON "card_networks"("code");

-- CreateIndex
CREATE UNIQUE INDEX "voucher_code_key" ON "voucher"("code");

-- CreateIndex
CREATE INDEX "voucher_bank_offer_bin_range_voucher_bank_offer_id_idx" ON "voucher_bank_offer_bin_range"("voucher_bank_offer_id");

-- CreateIndex
CREATE INDEX "voucher_valid_days_voucher_id_idx" ON "voucher_valid_days"("voucher_id");

-- CreateIndex
CREATE INDEX "voucher_blackout_dates_voucher_id_idx" ON "voucher_blackout_dates"("voucher_id");

-- CreateIndex
CREATE INDEX "offers_log_reservation_id_idx" ON "offers_log"("reservation_id");

-- CreateIndex
CREATE INDEX "offers_log_voucher_id_idx" ON "offers_log"("voucher_id");

-- CreateIndex
CREATE INDEX "offers_log_booking_status_idx" ON "offers_log"("booking_status");

-- CreateIndex
CREATE INDEX "email_log_to_email_idx" ON "email_log"("to_email");

-- CreateIndex
CREATE INDEX "email_log_status_idx" ON "email_log"("status");

-- CreateIndex
CREATE INDEX "email_log_created_at_idx" ON "email_log"("created_at");

-- CreateIndex
CREATE INDEX "sms_log_to_phone_idx" ON "sms_log"("to_phone");

-- CreateIndex
CREATE INDEX "sms_log_status_idx" ON "sms_log"("status");

-- CreateIndex
CREATE INDEX "sms_log_created_at_idx" ON "sms_log"("created_at");

-- CreateIndex
CREATE INDEX "_attribute_valueToproduct_B_index" ON "_attribute_valueToproduct"("B");

-- AddForeignKey
ALTER TABLE "country" ADD CONSTRAINT "country_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currency"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "country_denomination" ADD CONSTRAINT "country_denomination_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "city" ADD CONSTRAINT "city_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "language_translations" ADD CONSTRAINT "language_translations_language_id_fkey" FOREIGN KEY ("language_id") REFERENCES "languages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_tags" ADD CONSTRAINT "support_ticket_tags_support_ticket_id_fkey" FOREIGN KEY ("support_ticket_id") REFERENCES "support_tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_comments" ADD CONSTRAINT "support_ticket_comments_support_ticket_id_fkey" FOREIGN KEY ("support_ticket_id") REFERENCES "support_tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_comments" ADD CONSTRAINT "support_ticket_comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_attachments" ADD CONSTRAINT "support_ticket_attachments_support_ticket_id_fkey" FOREIGN KEY ("support_ticket_id") REFERENCES "support_tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_assignments" ADD CONSTRAINT "support_ticket_assignments_support_ticket_id_fkey" FOREIGN KEY ("support_ticket_id") REFERENCES "support_tickets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_assignments" ADD CONSTRAINT "support_ticket_assignments_assigned_user_id_fkey" FOREIGN KEY ("assigned_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_assignments" ADD CONSTRAINT "support_ticket_assignments_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_ticket_assignments" ADD CONSTRAINT "support_ticket_assignments_usersId_fkey" FOREIGN KEY ("usersId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_member" ADD CONSTRAINT "loyalty_member_tier_id_fkey" FOREIGN KEY ("tier_id") REFERENCES "loyalty_tier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_member" ADD CONSTRAINT "loyalty_member_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_earn_rule" ADD CONSTRAINT "loyalty_earn_rule_tier_id_fkey" FOREIGN KEY ("tier_id") REFERENCES "loyalty_tier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_redemption_rule" ADD CONSTRAINT "loyalty_redemption_rule_tier_id_fkey" FOREIGN KEY ("tier_id") REFERENCES "loyalty_tier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_point_ledger" ADD CONSTRAINT "loyalty_point_ledger_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "loyalty_member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_point_ledger" ADD CONSTRAINT "loyalty_point_ledger_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_earn_rule_audit_log" ADD CONSTRAINT "loyalty_earn_rule_audit_log_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "loyalty_earn_rule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_redemption_rule_audit_log" ADD CONSTRAINT "loyalty_redemption_rule_audit_log_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "loyalty_redemption_rule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_manual_adjustment" ADD CONSTRAINT "loyalty_manual_adjustment_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "loyalty_member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_manual_adjustment" ADD CONSTRAINT "loyalty_manual_adjustment_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_expertise_mapper" ADD CONSTRAINT "user_expertise_mapper_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_expertise_mapper" ADD CONSTRAINT "user_expertise_mapper_expertise_id_fkey" FOREIGN KEY ("expertise_id") REFERENCES "expertise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization" ADD CONSTRAINT "organization_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currency"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization" ADD CONSTRAINT "organization_timezone_id_fkey" FOREIGN KEY ("timezone_id") REFERENCES "timezone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization" ADD CONSTRAINT "organization_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization" ADD CONSTRAINT "organization_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "city"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "designation" ADD CONSTRAINT "designation_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employment_type" ADD CONSTRAINT "employment_type_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currency"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_gender_id_fkey" FOREIGN KEY ("gender_id") REFERENCES "genders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_designation_id_fkey" FOREIGN KEY ("designation_id") REFERENCES "designation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_employment_typeId_fkey" FOREIGN KEY ("employment_typeId") REFERENCES "employment_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_token" ADD CONSTRAINT "password_reset_token_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_business_unit_map" ADD CONSTRAINT "user_business_unit_map_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_business_unit_map" ADD CONSTRAINT "user_business_unit_map_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_business_unit_map" ADD CONSTRAINT "user_business_unit_map_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_location_map" ADD CONSTRAINT "user_location_map_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_location_map" ADD CONSTRAINT "user_location_map_bu_map_id_fkey" FOREIGN KEY ("bu_map_id") REFERENCES "user_business_unit_map"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_location_map" ADD CONSTRAINT "user_location_map_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sub_location_map" ADD CONSTRAINT "user_sub_location_map_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sub_location_map" ADD CONSTRAINT "user_sub_location_map_loc_map_id_fkey" FOREIGN KEY ("loc_map_id") REFERENCES "user_location_map"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sub_location_map" ADD CONSTRAINT "user_sub_location_map_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit" ADD CONSTRAINT "business_unit_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit" ADD CONSTRAINT "business_unit_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit" ADD CONSTRAINT "business_unit_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "city"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit" ADD CONSTRAINT "business_unit_timezone_id_fkey" FOREIGN KEY ("timezone_id") REFERENCES "timezone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_capacity" ADD CONSTRAINT "venue_capacity_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_capacity" ADD CONSTRAINT "venue_capacity_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_capacity" ADD CONSTRAINT "venue_capacity_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_capacity" ADD CONSTRAINT "venue_capacity_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit_role_mapper" ADD CONSTRAINT "business_unit_role_mapper_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit_role_mapper" ADD CONSTRAINT "business_unit_role_mapper_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit_role_mapper" ADD CONSTRAINT "business_unit_role_mapper_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menus" ADD CONSTRAINT "menus_menu_group_id_fkey" FOREIGN KEY ("menu_group_id") REFERENCES "menu_group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menus" ADD CONSTRAINT "menus_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "menus"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_menu_bookmark" ADD CONSTRAINT "user_menu_bookmark_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_menu_access" ADD CONSTRAINT "role_menu_access_bussiness_unit_role_id_fkey" FOREIGN KEY ("bussiness_unit_role_id") REFERENCES "business_unit_role_mapper"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_menu_access" ADD CONSTRAINT "role_menu_access_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "menus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "location" ADD CONSTRAINT "location_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "location" ADD CONSTRAINT "location_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "location" ADD CONSTRAINT "location_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "city"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "location" ADD CONSTRAINT "location_timezone_id_fkey" FOREIGN KEY ("timezone_id") REFERENCES "timezone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sub_location" ADD CONSTRAINT "sub_location_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_tax_type" ADD CONSTRAINT "organization_tax_type_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_tax_type" ADD CONSTRAINT "organization_tax_type_tax_type_id_fkey" FOREIGN KEY ("tax_type_id") REFERENCES "tax_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit_tax_type" ADD CONSTRAINT "business_unit_tax_type_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit_tax_type" ADD CONSTRAINT "business_unit_tax_type_tax_type_id_fkey" FOREIGN KEY ("tax_type_id") REFERENCES "tax_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "location_tax_type" ADD CONSTRAINT "location_tax_type_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "location_tax_type" ADD CONSTRAINT "location_tax_type_tax_type_id_fkey" FOREIGN KEY ("tax_type_id") REFERENCES "tax_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sub_location_tax_type" ADD CONSTRAINT "sub_location_tax_type_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sub_location_tax_type" ADD CONSTRAINT "sub_location_tax_type_tax_type_id_fkey" FOREIGN KEY ("tax_type_id") REFERENCES "tax_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_slot_distribution_mapper" ADD CONSTRAINT "time_slot_distribution_mapper_time_slot_range_id_fkey" FOREIGN KEY ("time_slot_range_id") REFERENCES "time_slot_range"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_slot_distribution_mapper" ADD CONSTRAINT "time_slot_distribution_mapper_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_slot_distribution_mapper" ADD CONSTRAINT "time_slot_distribution_mapper_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "time_slot_distribution_mapper" ADD CONSTRAINT "time_slot_distribution_mapper_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_class" ADD CONSTRAINT "ticket_class_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_type" ADD CONSTRAINT "ticket_type_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_card_class" ADD CONSTRAINT "price_card_class_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_card_class" ADD CONSTRAINT "price_card_class_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_card_ticket_types" ADD CONSTRAINT "price_card_ticket_types_price_card_class_id_fkey" FOREIGN KEY ("price_card_class_id") REFERENCES "price_card_class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_card_ticket_types" ADD CONSTRAINT "price_card_ticket_types_ticket_type_id_fkey" FOREIGN KEY ("ticket_type_id") REFERENCES "ticket_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_time_slot" ADD CONSTRAINT "product_time_slot_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_time_slot" ADD CONSTRAINT "product_time_slot_time_slot_range_id_fkey" FOREIGN KEY ("time_slot_range_id") REFERENCES "time_slot_range"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_time_slots_fkey" FOREIGN KEY ("time_slots") REFERENCES "product_time_slot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_pricing_rule_id_fkey" FOREIGN KEY ("pricing_rule_id") REFERENCES "wp_product_pricing_rules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_price_override" ADD CONSTRAINT "schedule_price_override_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_capacity_record" ADD CONSTRAINT "schedule_capacity_record_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_capacity_record" ADD CONSTRAINT "schedule_capacity_record_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_capacity_record" ADD CONSTRAINT "schedule_capacity_record_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_capacity_record" ADD CONSTRAINT "schedule_capacity_record_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_capacity_record" ADD CONSTRAINT "schedule_capacity_record_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_category" ADD CONSTRAINT "product_category_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_category" ADD CONSTRAINT "product_category_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_base_price_card_id_fkey" FOREIGN KEY ("base_price_card_id") REFERENCES "price_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_image" ADD CONSTRAINT "product_image_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attribute_value" ADD CONSTRAINT "attribute_value_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "attribute"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_attribute_value" ADD CONSTRAINT "product_attribute_value_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_attribute_value" ADD CONSTRAINT "product_attribute_value_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "attribute"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_addon" ADD CONSTRAINT "product_addon_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_addon" ADD CONSTRAINT "product_addon_addon_id_fkey" FOREIGN KEY ("addon_id") REFERENCES "addon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_distribution_channel" ADD CONSTRAINT "product_distribution_channel_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_distribution_channel" ADD CONSTRAINT "product_distribution_channel_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_distribution_channel" ADD CONSTRAINT "product_distribution_channel_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_distribution_channel" ADD CONSTRAINT "product_distribution_channel_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bundle" ADD CONSTRAINT "bundle_parent_product_id_fkey" FOREIGN KEY ("parent_product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bundle" ADD CONSTRAINT "bundle_child_product_id_fkey" FOREIGN KEY ("child_product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_price" ADD CONSTRAINT "product_price_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_price" ADD CONSTRAINT "product_price_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_price" ADD CONSTRAINT "product_price_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_access_rules" ADD CONSTRAINT "wp_product_access_rules_time_slot_range_id_fkey" FOREIGN KEY ("time_slot_range_id") REFERENCES "time_slot_range"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_access_rules" ADD CONSTRAINT "wp_product_access_rules_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_access_date_overrides" ADD CONSTRAINT "wp_product_access_date_overrides_access_rule_id_fkey" FOREIGN KEY ("access_rule_id") REFERENCES "wp_product_access_rules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_redemptions" ADD CONSTRAINT "wp_product_redemptions_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_redemptions" ADD CONSTRAINT "wp_product_redemptions_access_rule_id_fkey" FOREIGN KEY ("access_rule_id") REFERENCES "wp_product_access_rules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_pricing_rules" ADD CONSTRAINT "wp_product_pricing_rules_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_pricing_rules" ADD CONSTRAINT "wp_product_pricing_rules_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_pricing_rules" ADD CONSTRAINT "wp_product_pricing_rules_time_slot_range_id_fkey" FOREIGN KEY ("time_slot_range_id") REFERENCES "time_slot_range"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_pricing_rules" ADD CONSTRAINT "wp_product_pricing_rules_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_pricing_rule_products" ADD CONSTRAINT "wp_product_pricing_rule_products_pricing_rule_id_fkey" FOREIGN KEY ("pricing_rule_id") REFERENCES "wp_product_pricing_rules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_pricing_rule_products" ADD CONSTRAINT "wp_product_pricing_rule_products_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_pricing_rule_products" ADD CONSTRAINT "wp_product_pricing_rule_products_time_slot_range_id_fkey" FOREIGN KEY ("time_slot_range_id") REFERENCES "time_slot_range"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_pricing_rule_dates" ADD CONSTRAINT "wp_product_pricing_rule_dates_pricing_rule_id_fkey" FOREIGN KEY ("pricing_rule_id") REFERENCES "wp_product_pricing_rules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wp_product_pricing_rule_weekdays" ADD CONSTRAINT "wp_product_pricing_rule_weekdays_pricing_rule_id_fkey" FOREIGN KEY ("pricing_rule_id") REFERENCES "wp_product_pricing_rules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_external_distributor_id_fkey" FOREIGN KEY ("external_distributor_id") REFERENCES "distributor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item" ADD CONSTRAINT "reservation_item_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item" ADD CONSTRAINT "reservation_item_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item" ADD CONSTRAINT "reservation_item_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item" ADD CONSTRAINT "reservation_item_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item" ADD CONSTRAINT "reservation_item_ticket_type_id_fkey" FOREIGN KEY ("ticket_type_id") REFERENCES "ticket_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item_tax" ADD CONSTRAINT "reservation_item_tax_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item_tax" ADD CONSTRAINT "reservation_item_tax_reservation_item_id_fkey" FOREIGN KEY ("reservation_item_id") REFERENCES "reservation_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item_tax" ADD CONSTRAINT "reservation_item_tax_tax_type_id_fkey" FOREIGN KEY ("tax_type_id") REFERENCES "tax_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item_addons" ADD CONSTRAINT "reservation_item_addons_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item_addons" ADD CONSTRAINT "reservation_item_addons_reservation_item_id_fkey" FOREIGN KEY ("reservation_item_id") REFERENCES "reservation_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item_addons" ADD CONSTRAINT "reservation_item_addons_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item_addons" ADD CONSTRAINT "reservation_item_addons_addon_id_fkey" FOREIGN KEY ("addon_id") REFERENCES "addon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_format_builder" ADD CONSTRAINT "print_format_builder_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_master" ADD CONSTRAINT "transaction_master_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_master" ADD CONSTRAINT "transaction_master_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_master" ADD CONSTRAINT "transaction_master_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_master" ADD CONSTRAINT "transaction_master_payment_mode_id_fkey" FOREIGN KEY ("payment_mode_id") REFERENCES "payment_mode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_master" ADD CONSTRAINT "transaction_master_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_master" ADD CONSTRAINT "transaction_master_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currency"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_payment" ADD CONSTRAINT "transaction_payment_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currency"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_payment" ADD CONSTRAINT "transaction_payment_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_payment" ADD CONSTRAINT "transaction_payment_payment_mode_id_fkey" FOREIGN KEY ("payment_mode_id") REFERENCES "payment_mode"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_gateway_log" ADD CONSTRAINT "payment_gateway_log_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_gateway_log" ADD CONSTRAINT "payment_gateway_log_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "transaction_payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_code" ADD CONSTRAINT "access_code_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "media_definition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_code" ADD CONSTRAINT "access_code_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_calendar" ADD CONSTRAINT "access_calendar_access_code_id_fkey" FOREIGN KEY ("access_code_id") REFERENCES "access_code"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_calendar" ADD CONSTRAINT "access_calendar_event_rule_id_fkey" FOREIGN KEY ("event_rule_id") REFERENCES "event_rule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terminal" ADD CONSTRAINT "terminal_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device" ADD CONSTRAINT "device_device_type_id_fkey" FOREIGN KEY ("device_type_id") REFERENCES "device_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terminal_devices" ADD CONSTRAINT "terminal_devices_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terminal_devices" ADD CONSTRAINT "terminal_devices_device_type_id_fkey" FOREIGN KEY ("device_type_id") REFERENCES "device_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terminal_devices" ADD CONSTRAINT "terminal_devices_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "device"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_layout_element" ADD CONSTRAINT "print_layout_element_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "print_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_job" ADD CONSTRAINT "print_job_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "print_template"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_job" ADD CONSTRAINT "print_job_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_job" ADD CONSTRAINT "print_job_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "print_job" ADD CONSTRAINT "print_job_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "barcode_scan_link" ADD CONSTRAINT "barcode_scan_link_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "barcode_scan_link" ADD CONSTRAINT "barcode_scan_link_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributor" ADD CONSTRAINT "distributor_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributor_setting" ADD CONSTRAINT "distributor_setting_distributor_id_fkey" FOREIGN KEY ("distributor_id") REFERENCES "distributor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributor_setting" ADD CONSTRAINT "distributor_setting_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributor_setting" ADD CONSTRAINT "distributor_setting_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributor_setting" ADD CONSTRAINT "distributor_setting_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bank_bin_ranges" ADD CONSTRAINT "bank_bin_ranges_bank_id_fkey" FOREIGN KEY ("bank_id") REFERENCES "bank"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bank_card_networks" ADD CONSTRAINT "bank_card_networks_bank_id_fkey" FOREIGN KEY ("bank_id") REFERENCES "bank"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bank_card_networks" ADD CONSTRAINT "bank_card_networks_card_network_id_fkey" FOREIGN KEY ("card_network_id") REFERENCES "card_networks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_value_settings" ADD CONSTRAINT "voucher_value_settings_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_value_settings" ADD CONSTRAINT "voucher_value_settings_free_ticket_type_id_fkey" FOREIGN KEY ("free_ticket_type_id") REFERENCES "ticket_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_value_settings" ADD CONSTRAINT "voucher_value_settings_free_ticket_class_id_fkey" FOREIGN KEY ("free_ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_applicability_scope" ADD CONSTRAINT "voucher_applicability_scope_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_applicability_scope" ADD CONSTRAINT "voucher_applicability_scope_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_applicability_scope" ADD CONSTRAINT "voucher_applicability_scope_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_applicability_scope" ADD CONSTRAINT "voucher_applicability_scope_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_applicability_scope" ADD CONSTRAINT "voucher_applicability_scope_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_applicability_scope" ADD CONSTRAINT "voucher_applicability_scope_ticket_type_id_fkey" FOREIGN KEY ("ticket_type_id") REFERENCES "ticket_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_applicability_scope" ADD CONSTRAINT "voucher_applicability_scope_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_usage_limit" ADD CONSTRAINT "voucher_usage_limit_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_bank_offer" ADD CONSTRAINT "voucher_bank_offer_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_bank_offer" ADD CONSTRAINT "voucher_bank_offer_bank_id_fkey" FOREIGN KEY ("bank_id") REFERENCES "bank"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_bank_offer_bin_range" ADD CONSTRAINT "voucher_bank_offer_bin_range_voucher_bank_offer_id_fkey" FOREIGN KEY ("voucher_bank_offer_id") REFERENCES "voucher_bank_offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_bank_offer_bin_range" ADD CONSTRAINT "voucher_bank_offer_bin_range_bin_range_id_fkey" FOREIGN KEY ("bin_range_id") REFERENCES "bank_bin_ranges"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_bank_offer_card_network" ADD CONSTRAINT "voucher_bank_offer_card_network_voucher_bank_offer_id_fkey" FOREIGN KEY ("voucher_bank_offer_id") REFERENCES "voucher_bank_offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_bank_offer_card_network" ADD CONSTRAINT "voucher_bank_offer_card_network_card_network_id_fkey" FOREIGN KEY ("card_network_id") REFERENCES "card_networks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_valid_days" ADD CONSTRAINT "voucher_valid_days_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_blackout_dates" ADD CONSTRAINT "voucher_blackout_dates_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_sponsors" ADD CONSTRAINT "voucher_sponsors_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_redemption" ADD CONSTRAINT "voucher_redemption_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_redemption" ADD CONSTRAINT "voucher_redemption_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_redemption" ADD CONSTRAINT "voucher_redemption_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_audit_log" ADD CONSTRAINT "voucher_audit_log_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_notification" ADD CONSTRAINT "voucher_notification_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_notification_recipients" ADD CONSTRAINT "voucher_notification_recipients_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_notification_recipients" ADD CONSTRAINT "voucher_notification_recipients_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offers_log" ADD CONSTRAINT "offers_log_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offers_log" ADD CONSTRAINT "offers_log_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offers_log" ADD CONSTRAINT "offers_log_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offers_log" ADD CONSTRAINT "offers_log_pos_user_id_fkey" FOREIGN KEY ("pos_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session" ADD CONSTRAINT "pos_session_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session" ADD CONSTRAINT "pos_session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session" ADD CONSTRAINT "pos_session_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session" ADD CONSTRAINT "pos_session_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session" ADD CONSTRAINT "pos_session_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session_balance" ADD CONSTRAINT "pos_session_balance_pos_session_id_fkey" FOREIGN KEY ("pos_session_id") REFERENCES "pos_session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session_balance" ADD CONSTRAINT "pos_session_balance_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currency"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_attribute_valueToproduct" ADD CONSTRAINT "_attribute_valueToproduct_A_fkey" FOREIGN KEY ("A") REFERENCES "attribute_value"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_attribute_valueToproduct" ADD CONSTRAINT "_attribute_valueToproduct_B_fkey" FOREIGN KEY ("B") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ---------------------------------------------- first migration ----------------------------------------------
-- Remove ticket_type_id from schedule_capacity_record and update triggers for flexible capacity

-- Step 1: Drop the old unique constraint
ALTER TABLE "schedule_capacity_record" DROP CONSTRAINT IF EXISTS "unique_schedule_capacity_record_key";

-- Step 2: Drop the foreign key constraint on ticket_type_id
ALTER TABLE "schedule_capacity_record" DROP CONSTRAINT IF EXISTS "schedule_capacity_record_ticket_type_id_fkey";

-- Step 3: Merge duplicate records (same schedule/class but different ticket_type_id)
-- This step is already done by fix_duplicates.sql, but keeping for completeness
-- The duplicates should already be merged, so we can proceed to drop the column

-- Step 6: Drop the ticket_type_id column
ALTER TABLE "schedule_capacity_record" DROP COLUMN IF EXISTS "ticket_type_id";

-- Step 7: Create new unique constraint without ticket_type_id
ALTER TABLE "schedule_capacity_record" 
ADD CONSTRAINT "unique_schedule_capacity_record_key" 
UNIQUE ("business_unit_id", "product_id", "schedule_id", "ticket_class_id", "is_deleted");

-- Step 5: Update triggers to handle flexible capacity
DROP TRIGGER IF EXISTS reservation_item_capacity_trigger ON reservation_item;
DROP TRIGGER IF EXISTS reservation_status_update_trigger ON reservation;
DROP FUNCTION IF EXISTS update_capacity_on_reservation_item_change();
DROP FUNCTION IF EXISTS update_capacity_on_reservation_status_change();

-- Trigger function for reservation_item changes (handles flexible capacity)
CREATE OR REPLACE FUNCTION update_capacity_on_reservation_item_change()
RETURNS TRIGGER AS $$
DECLARE
    reservation_status reservation_status;
    qty_old INTEGER := COALESCE(OLD.quantity, 0);
    qty_new INTEGER := COALESCE(NEW.quantity, 0);
    qty_delta INTEGER := 0;
    is_flexible_capacity BOOLEAN;
BEGIN
    -- Find reservation status
    SELECT status INTO reservation_status
    FROM reservation
    WHERE id = COALESCE(NEW.reservation_id, OLD.reservation_id) AND is_deleted = false;

    IF reservation_status IS NULL THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    -- Only affect capacity for ACTIVE / ON_HOLD reservations
    IF reservation_status NOT IN ('ACTIVE', 'ON_HOLD') THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    qty_delta := qty_new - qty_old;

    IF qty_delta = 0 THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    -- Check if capacity is flexible for this schedule
    SELECT is_flexible INTO is_flexible_capacity
    FROM schedule_capacity_record
    WHERE schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id)
      AND product_id = COALESCE(NEW.product_id, OLD.product_id)
      AND ticket_class_id = COALESCE(NEW.ticket_class_id, OLD.ticket_class_id)
      AND is_deleted = false
    LIMIT 1;

    -- If flexible: update ALL ticket classes for this schedule
    -- If fixed: update only the specific ticket class
    IF is_flexible_capacity = true THEN
        -- Update all classes for this schedule/product
        IF qty_delta > 0 THEN
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = reserved_capacity + qty_delta,
                remaining_capacity = remaining_capacity - qty_delta,
                updated_at = NOW()
            WHERE
                schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id) AND
                product_id = COALESCE(NEW.product_id, OLD.product_id) AND
                is_deleted = false;
        ELSE
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = GREATEST(0, reserved_capacity + qty_delta),
                remaining_capacity = remaining_capacity - qty_delta,
                updated_at = NOW()
            WHERE
                schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id) AND
                product_id = COALESCE(NEW.product_id, OLD.product_id) AND
                is_deleted = false;
        END IF;
    ELSE
        -- Fixed capacity: update only the specific ticket class
        IF qty_delta > 0 THEN
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = reserved_capacity + qty_delta,
                remaining_capacity = remaining_capacity - qty_delta,
                updated_at = NOW()
            WHERE
                schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id) AND
                product_id = COALESCE(NEW.product_id, OLD.product_id) AND
                ticket_class_id = COALESCE(NEW.ticket_class_id, OLD.ticket_class_id) AND
                is_deleted = false;
        ELSE
            UPDATE schedule_capacity_record
            SET
                reserved_capacity = GREATEST(0, reserved_capacity + qty_delta),
                remaining_capacity = remaining_capacity - qty_delta,
                updated_at = NOW()
            WHERE
                schedule_id = COALESCE(NEW.schedule_id, OLD.schedule_id) AND
                product_id = COALESCE(NEW.product_id, OLD.product_id) AND
                ticket_class_id = COALESCE(NEW.ticket_class_id, OLD.ticket_class_id) AND
                is_deleted = false;
        END IF;
    END IF;

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Trigger function for reservation status changes (handles flexible capacity)
CREATE OR REPLACE FUNCTION update_capacity_on_reservation_status_change()
RETURNS TRIGGER AS $$
DECLARE
    item RECORD;
    is_flexible_capacity BOOLEAN;
BEGIN
    -- Only proceed if status actually changed
    IF OLD.status = NEW.status THEN
        RETURN NEW;
    END IF;

    -- For each reservation_item of this reservation
    FOR item IN
        SELECT
            ri.quantity,
            ri.schedule_id,
            ri.product_id,
            ri.ticket_class_id
        FROM reservation_item ri
        WHERE ri.reservation_id = NEW.id
    LOOP
        -- Check if capacity is flexible for this schedule
        SELECT is_flexible INTO is_flexible_capacity
        FROM schedule_capacity_record
        WHERE schedule_id = item.schedule_id
          AND product_id = item.product_id
          AND ticket_class_id = item.ticket_class_id
          AND is_deleted = false
        LIMIT 1;

        -- Case 1: To CONVERTED => everything becomes SOLD
        IF NEW.status = 'CONVERTED' THEN
            IF is_flexible_capacity = true THEN
                -- Update all classes for this schedule
                UPDATE schedule_capacity_record
                SET
                    reserved_capacity  = GREATEST(0, reserved_capacity - item.quantity),
                    sold_capacity      = sold_capacity + item.quantity,
                    updated_at         = NOW()
                WHERE
                    schedule_id    = item.schedule_id AND
                    product_id     = item.product_id AND
                    is_deleted     = false;
            ELSE
                -- Update only this class
                UPDATE schedule_capacity_record
                SET
                    reserved_capacity  = GREATEST(0, reserved_capacity - item.quantity),
                    sold_capacity      = sold_capacity + item.quantity,
                    updated_at         = NOW()
                WHERE
                    schedule_id    = item.schedule_id AND
                    product_id     = item.product_id AND
                    ticket_class_id = item.ticket_class_id AND
                    is_deleted     = false;
            END IF;

        -- Case 2: To CANCELLED or EXPIRED => release back to remaining
        ELSIF NEW.status IN ('CANCELLED', 'EXPIRED') THEN
            IF OLD.status IN ('ACTIVE', 'ON_HOLD') THEN
                -- reserved -> remaining
                IF is_flexible_capacity = true THEN
                    UPDATE schedule_capacity_record
                    SET
                        reserved_capacity  = GREATEST(0, reserved_capacity - item.quantity),
                        remaining_capacity = remaining_capacity + item.quantity,
                        updated_at         = NOW()
                    WHERE
                        schedule_id    = item.schedule_id AND
                        product_id     = item.product_id AND
                        is_deleted     = false;
                ELSE
                    UPDATE schedule_capacity_record
                    SET
                        reserved_capacity  = GREATEST(0, reserved_capacity - item.quantity),
                        remaining_capacity = remaining_capacity + item.quantity,
                        updated_at         = NOW()
                    WHERE
                        schedule_id    = item.schedule_id AND
                        product_id     = item.product_id AND
                        ticket_class_id = item.ticket_class_id AND
                        is_deleted     = false;
                END IF;
            ELSIF OLD.status = 'CONVERTED' THEN
                -- sold -> remaining
                IF is_flexible_capacity = true THEN
                    UPDATE schedule_capacity_record
                    SET
                        sold_capacity      = GREATEST(0, sold_capacity - item.quantity),
                        remaining_capacity = remaining_capacity + item.quantity,
                        updated_at         = NOW()
                    WHERE
                        schedule_id    = item.schedule_id AND
                        product_id     = item.product_id AND
                        is_deleted     = false;
                ELSE
                    UPDATE schedule_capacity_record
                    SET
                        sold_capacity      = GREATEST(0, sold_capacity - item.quantity),
                        remaining_capacity = remaining_capacity + item.quantity,
                        updated_at         = NOW()
                    WHERE
                        schedule_id    = item.schedule_id AND
                        product_id     = item.product_id AND
                        ticket_class_id = item.ticket_class_id AND
                        is_deleted     = false;
                END IF;
            END IF;

        -- Case 3: From CANCELLED/EXPIRED back to ACTIVE/ON_HOLD => remaining -> reserved
        ELSIF OLD.status IN ('CANCELLED', 'EXPIRED') AND NEW.status IN ('ACTIVE', 'ON_HOLD') THEN
            IF is_flexible_capacity = true THEN
                UPDATE schedule_capacity_record
                SET
                    reserved_capacity  = reserved_capacity + item.quantity,
                    remaining_capacity = remaining_capacity - item.quantity,
                    updated_at         = NOW()
                WHERE
                    schedule_id    = item.schedule_id AND
                    product_id     = item.product_id AND
                    is_deleted     = false;
            ELSE
                UPDATE schedule_capacity_record
                SET
                    reserved_capacity  = reserved_capacity + item.quantity,
                    remaining_capacity = remaining_capacity - item.quantity,
                    updated_at         = NOW()
                WHERE
                    schedule_id    = item.schedule_id AND
                    product_id     = item.product_id AND
                    ticket_class_id = item.ticket_class_id AND
                    is_deleted     = false;
            END IF;

        -- Case 4: From CONVERTED back to ACTIVE/ON_HOLD => sold -> reserved
        ELSIF OLD.status = 'CONVERTED' AND NEW.status IN ('ACTIVE', 'ON_HOLD') THEN
            IF is_flexible_capacity = true THEN
                UPDATE schedule_capacity_record
                SET
                    reserved_capacity  = reserved_capacity + item.quantity,
                    sold_capacity      = GREATEST(0, sold_capacity - item.quantity),
                    updated_at         = NOW()
                WHERE
                    schedule_id    = item.schedule_id AND
                    product_id     = item.product_id AND
                    is_deleted     = false;
            ELSE
                UPDATE schedule_capacity_record
                SET
                    reserved_capacity  = reserved_capacity + item.quantity,
                    sold_capacity      = GREATEST(0, sold_capacity - item.quantity),
                    updated_at         = NOW()
                WHERE
                    schedule_id    = item.schedule_id AND
                    product_id     = item.product_id AND
                    ticket_class_id = item.ticket_class_id AND
                    is_deleted     = false;
            END IF;
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate triggers
CREATE TRIGGER reservation_item_capacity_trigger
    AFTER INSERT OR UPDATE OR DELETE ON reservation_item
    FOR EACH ROW
    EXECUTE FUNCTION update_capacity_on_reservation_item_change();

CREATE TRIGGER reservation_status_update_trigger
    AFTER UPDATE OF status ON reservation
    FOR EACH ROW
    EXECUTE FUNCTION update_capacity_on_reservation_status_change();



-- ---------------------------------------------- second migration ----------------------------------------------

-- Add check constraints to prevent negative capacity values
-- This ensures data integrity and prevents overbooking scenarios

-- Constraint to prevent negative remaining capacity
ALTER TABLE "schedule_capacity_record"
ADD CONSTRAINT "check_remaining_capacity_non_negative"
CHECK ("remaining_capacity" >= 0);

-- Constraint to prevent negative reserved capacity
ALTER TABLE "schedule_capacity_record"
ADD CONSTRAINT "check_reserved_capacity_non_negative"
CHECK ("reserved_capacity" >= 0);

-- Constraint to prevent negative sold capacity
ALTER TABLE "schedule_capacity_record"
ADD CONSTRAINT "check_sold_capacity_non_negative"
CHECK ("sold_capacity" >= 0);
