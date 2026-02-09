/*
  Warnings:

  - The values [UPDATE_FIRMWARE,UPDATE_DRIVER,GET_STATUS,GET_DEVICE_INFO,GET_DEVICE_LOG] on the enum `CommandType` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `grand_total` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `item_addon_amounts` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `item_quantities` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `item_tax_amounts` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `item_total_prices` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `item_unit_prices` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `product_categories` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `product_ids` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `product_names` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `product_skus` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `product_types` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `schedule_dates` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `schedule_days_of_week` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `schedule_end_times` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `schedule_ids` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `schedule_start_times` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `seat_ids` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `seat_names` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `seat_numbers` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `ticket_class_ids` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `ticket_class_names` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `ticket_type_ids` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `ticket_type_names` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `total_quantity` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `total_tickets` on the `booking_record` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[organization_id,sku]` on the table `product` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `product_id` to the `booking_record` table without a default value. This is not possible if the table is not empty.
  - Added the required column `product_name` to the `booking_record` table without a default value. This is not possible if the table is not empty.
  - Added the required column `quantity` to the `booking_record` table without a default value. This is not possible if the table is not empty.
  - Added the required column `reservation_item_id` to the `booking_record` table without a default value. This is not possible if the table is not empty.
  - Added the required column `total_price` to the `booking_record` table without a default value. This is not possible if the table is not empty.
  - Added the required column `unit_price` to the `booking_record` table without a default value. This is not possible if the table is not empty.
  - Added the required column `format_type` to the `print_format_builder` table without a default value. This is not possible if the table is not empty.
  - Added the required column `paper_height` to the `print_format_builder` table without a default value. This is not possible if the table is not empty.
  - Added the required column `paper_size` to the `print_format_builder` table without a default value. This is not possible if the table is not empty.
  - Added the required column `paper_width` to the `print_format_builder` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "skill_level" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL');

-- CreateEnum
CREATE TYPE "format" AS ENUM ('ONLINE', 'IN_PERSON');

-- CreateEnum
CREATE TYPE "course_type" AS ENUM ('FIXED', 'FLEXIBLE');

-- CreateEnum
CREATE TYPE "schedule_type" AS ENUM ('COURSE', 'ROLE', 'PRIVATE_SESSION', 'BREAK');

-- CreateEnum
CREATE TYPE "schedule_Status" AS ENUM ('SCHEDULED', 'BOOKED', 'CANCELLED', 'UNAVAILABLE');

-- CreateEnum
CREATE TYPE "course_schedule_transaction_status" AS ENUM ('PENDING', 'ATTENDED', 'ABSENT', 'CANCELLED', 'POSTPONED');

-- CreateEnum
CREATE TYPE "course_enrollment_status" AS ENUM ('PENDING', 'ENROLLED', 'CANCELLED');

-- AlterEnum
BEGIN;
CREATE TYPE "CommandType_new" AS ENUM ('SHOW_LABEL', 'HIDE_LABEL', 'SHOW_DEBUG_INFO', 'HIDE_DEBUG_INFO', 'REBOOT', 'RELOAD', 'SHUTDOWN', 'SCREENSHOT', 'CLEAR_CACHE');
ALTER TABLE "terminal_commands" ALTER COLUMN "command_type" TYPE "CommandType_new" USING ("command_type"::text::"CommandType_new");
ALTER TYPE "CommandType" RENAME TO "CommandType_old";
ALTER TYPE "CommandType_new" RENAME TO "CommandType";
DROP TYPE "public"."CommandType_old";
COMMIT;

-- AlterEnum
ALTER TYPE "product_type" ADD VALUE 'COURSE';

-- DropIndex
DROP INDEX "product_sku_key";

-- AlterTable
ALTER TABLE "booking_record" DROP COLUMN "grand_total",
DROP COLUMN "item_addon_amounts",
DROP COLUMN "item_quantities",
DROP COLUMN "item_tax_amounts",
DROP COLUMN "item_total_prices",
DROP COLUMN "item_unit_prices",
DROP COLUMN "product_categories",
DROP COLUMN "product_ids",
DROP COLUMN "product_names",
DROP COLUMN "product_skus",
DROP COLUMN "product_types",
DROP COLUMN "schedule_dates",
DROP COLUMN "schedule_days_of_week",
DROP COLUMN "schedule_end_times",
DROP COLUMN "schedule_ids",
DROP COLUMN "schedule_start_times",
DROP COLUMN "seat_ids",
DROP COLUMN "seat_names",
DROP COLUMN "seat_numbers",
DROP COLUMN "ticket_class_ids",
DROP COLUMN "ticket_class_names",
DROP COLUMN "ticket_type_ids",
DROP COLUMN "ticket_type_names",
DROP COLUMN "total_quantity",
DROP COLUMN "total_tickets",
ADD COLUMN     "payment_notes" TEXT,
ADD COLUMN     "product_business_unit_id" INTEGER,
ADD COLUMN     "product_business_unit_name" TEXT,
ADD COLUMN     "product_category" TEXT,
ADD COLUMN     "product_id" INTEGER NOT NULL,
ADD COLUMN     "product_location_id" INTEGER,
ADD COLUMN     "product_location_name" TEXT,
ADD COLUMN     "product_name" TEXT NOT NULL,
ADD COLUMN     "product_sku" TEXT,
ADD COLUMN     "product_sub_location_id" INTEGER,
ADD COLUMN     "product_sub_location_name" TEXT,
ADD COLUMN     "product_type" TEXT,
ADD COLUMN     "quantity" INTEGER NOT NULL,
ADD COLUMN     "reservation_item_id" INTEGER NOT NULL,
ADD COLUMN     "schedule_date" TIMESTAMP(3),
ADD COLUMN     "schedule_day" TEXT,
ADD COLUMN     "schedule_end" TIMESTAMP(3),
ADD COLUMN     "schedule_id" INTEGER,
ADD COLUMN     "schedule_start" TIMESTAMP(3),
ADD COLUMN     "seat_id" INTEGER,
ADD COLUMN     "seat_name" TEXT,
ADD COLUMN     "seat_number" TEXT,
ADD COLUMN     "ticket_class_id" INTEGER,
ADD COLUMN     "ticket_class_name" TEXT,
ADD COLUMN     "ticket_type_id" INTEGER,
ADD COLUMN     "ticket_type_name" TEXT,
ADD COLUMN     "total_price" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "unit_price" DECIMAL(10,2) NOT NULL;

-- AlterTable
ALTER TABLE "business_unit" ADD COLUMN     "closing_hours" TIMESTAMP(3),
ADD COLUMN     "has_cashcard" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "has_course" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "interval" INTEGER NOT NULL DEFAULT 15,
ADD COLUMN     "opening_hours" TIMESTAMP(3),
ADD COLUMN     "time_format_in_hrs" INTEGER NOT NULL DEFAULT 24;

-- AlterTable
ALTER TABLE "distributor" ADD COLUMN     "contact_phone_country_code" TEXT;

-- AlterTable
ALTER TABLE "print_format_builder" ADD COLUMN     "font_family" TEXT,
ADD COLUMN     "format_type" TEXT NOT NULL,
ADD COLUMN     "paper_height" INTEGER NOT NULL,
ADD COLUMN     "paper_size" TEXT NOT NULL,
ADD COLUMN     "paper_width" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "product" ADD COLUMN     "accessibility_notes" TEXT,
ADD COLUMN     "course_type" "course_type",
ADD COLUMN     "days_of_week" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "end_date" TIMESTAMP(3),
ADD COLUMN     "format" "format",
ADD COLUMN     "instructor_notes" TEXT,
ADD COLUMN     "is_featured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_virtual" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "learning_objectives" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "materials_included" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "materials_required" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "max_age" INTEGER,
ADD COLUMN     "max_capacity" INTEGER,
ADD COLUMN     "meeting_link" TEXT,
ADD COLUMN     "meeting_platform" TEXT,
ADD COLUMN     "min_age" INTEGER,
ADD COLUMN     "participant_notes" TEXT,
ADD COLUMN     "prerequisites" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "registration_end" TIMESTAMP(3),
ADD COLUMN     "registration_start" TIMESTAMP(3),
ADD COLUMN     "skill_level" "skill_level",
ADD COLUMN     "start_date" TIMESTAMP(3),
ADD COLUMN     "thumbnail_url" TEXT,
ADD COLUMN     "total_days" INTEGER;

-- AlterTable
ALTER TABLE "reservation_item" ADD COLUMN     "course_days" TEXT[],
ADD COLUMN     "course_flexible_start_date" TIMESTAMP(3),
ADD COLUMN     "course_session_count" INTEGER;

-- AlterTable
ALTER TABLE "terminal" ADD COLUMN     "device_name" TEXT,
ADD COLUMN     "device_os" TEXT,
ADD COLUMN     "device_os_version" TEXT,
ADD COLUMN     "hardware_id" TEXT,
ADD COLUMN     "is_alive_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "bio" TEXT,
ADD COLUMN     "business_unit_id" INTEGER,
ADD COLUMN     "github_url" TEXT,
ADD COLUMN     "image_url" TEXT,
ADD COLUMN     "is_instructor" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "linkedin_url" TEXT,
ADD COLUMN     "location" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "shift_end_time" TIMESTAMP(3),
ADD COLUMN     "shift_start_time" TIMESTAMP(3),
ADD COLUMN     "sort_order_certifications" INTEGER DEFAULT 0,
ADD COLUMN     "sort_order_education" INTEGER DEFAULT 0,
ADD COLUMN     "sort_order_skills" INTEGER DEFAULT 0,
ADD COLUMN     "sort_order_work_experience" INTEGER DEFAULT 0,
ADD COLUMN     "twitter_url" TEXT,
ADD COLUMN     "website_url" TEXT,
ADD COLUMN     "years_experience" INTEGER;

-- CreateTable
CREATE TABLE "instructor_skills" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "level" TEXT,
    "sort_order" INTEGER DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "instructor_skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instructor_education" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "school_name" TEXT NOT NULL,
    "degree" TEXT,
    "field_of_study" TEXT,
    "start_date" TIMESTAMP(3),
    "end_date" TIMESTAMP(3),
    "sort_order" INTEGER DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "instructor_education_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instructor_certifications" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "url" TEXT,
    "expiration_date" TIMESTAMP(3),
    "issue_date" TIMESTAMP(3),
    "sort_order" INTEGER DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "instructor_certifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instructor_work_experience" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "company_name" TEXT NOT NULL,
    "position" TEXT,
    "start_date" TIMESTAMP(3),
    "end_date" TIMESTAMP(3),
    "description" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sort_order" INTEGER DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "instructor_work_experience_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "business_unit_instructor_roles" (
    "id" SERIAL NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "business_unit_instructor_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_instructor" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "instructor_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_instructor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_module" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "content" TEXT,
    "module_number" INTEGER NOT NULL,
    "learning_objectives" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "resources" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sort_order" INTEGER DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_module_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schedule_template" (
    "id" SERIAL NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "instructor_id" INTEGER,
    "instructor_role_id" INTEGER,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "start_time" TIMESTAMP(3) NOT NULL,
    "end_time" TIMESTAMP(3) NOT NULL,
    "used_dates" INTEGER[],
    "schedule_type" "schedule_type" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "schedule_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_schedule" (
    "id" SERIAL NOT NULL,
    "business_unit_id" INTEGER NOT NULL,
    "instructor_id" INTEGER,
    "time_slot_id" INTEGER,
    "attribute_id" INTEGER,
    "group_identifier_key" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "start_time" TIMESTAMP(3),
    "end_time" TIMESTAMP(3),
    "schedule_type" "schedule_type" NOT NULL,
    "course_id" INTEGER,
    "instructor_role_id" INTEGER,
    "customer_name" TEXT,
    "customer_email" TEXT,
    "customer_phone" TEXT,
    "is_paid" BOOLEAN NOT NULL DEFAULT false,
    "schedule_Status" "schedule_Status" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_schedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instructor_rotation" (
    "course_id" INTEGER NOT NULL,
    "last_instructor_id" INTEGER NOT NULL,

    CONSTRAINT "instructor_rotation_pkey" PRIMARY KEY ("course_id")
);

-- CreateTable
CREATE TABLE "course_schedule_customer_mapper" (
    "id" SERIAL NOT NULL,
    "course_schedule_id" INTEGER NOT NULL,
    "customer_id" INTEGER,
    "transaction_id" INTEGER,
    "enrollment_id" INTEGER,
    "attribute_id" INTEGER,
    "date" TIMESTAMP(3),
    "day" TEXT,
    "status" "course_schedule_transaction_status" NOT NULL,
    "postponed_date" TIMESTAMP(3),
    "postponed_reason" TEXT,
    "postponed_to_date" TIMESTAMP(3),
    "comments" TEXT,
    "rating" INTEGER,
    "feedback" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_schedule_customer_mapper_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_enrollment" (
    "id" SERIAL NOT NULL,
    "customer_id" INTEGER NOT NULL,
    "transaction_id" INTEGER NOT NULL,
    "enrollment_status" "course_enrollment_status" NOT NULL DEFAULT 'PENDING',
    "meta" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_enrollment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_session" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "time_slot_id" INTEGER,
    "attribute_id" INTEGER,
    "instructor_id" INTEGER,
    "session_dates" TIMESTAMP(3)[],
    "days_of_week" TEXT[],
    "excluded_dates" TIMESTAMP(3)[] DEFAULT ARRAY[]::TIMESTAMP(3)[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_pricing" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "days_per_week" INTEGER,
    "session_count" INTEGER,
    "pricing_type" TEXT,
    "price_card_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_pricing_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "course_session_product_id_idx" ON "course_session"("product_id");

-- CreateIndex
CREATE INDEX "course_session_time_slot_id_idx" ON "course_session"("time_slot_id");

-- CreateIndex
CREATE INDEX "course_pricing_product_id_idx" ON "course_pricing"("product_id");

-- CreateIndex
CREATE INDEX "course_pricing_price_card_id_idx" ON "course_pricing"("price_card_id");

-- CreateIndex
CREATE UNIQUE INDEX "course_pricing_product_id_days_per_week_session_count_is_de_key" ON "course_pricing"("product_id", "days_per_week", "session_count", "is_deleted");

-- CreateIndex
CREATE UNIQUE INDEX "product_organization_id_sku_key" ON "product"("organization_id", "sku");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instructor_skills" ADD CONSTRAINT "instructor_skills_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instructor_education" ADD CONSTRAINT "instructor_education_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instructor_certifications" ADD CONSTRAINT "instructor_certifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instructor_work_experience" ADD CONSTRAINT "instructor_work_experience_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_unit_instructor_roles" ADD CONSTRAINT "business_unit_instructor_roles_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_instructor" ADD CONSTRAINT "course_instructor_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_instructor" ADD CONSTRAINT "course_instructor_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_module" ADD CONSTRAINT "course_module_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_template" ADD CONSTRAINT "schedule_template_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_template" ADD CONSTRAINT "schedule_template_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_template" ADD CONSTRAINT "schedule_template_instructor_role_id_fkey" FOREIGN KEY ("instructor_role_id") REFERENCES "business_unit_instructor_roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule" ADD CONSTRAINT "course_schedule_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule" ADD CONSTRAINT "course_schedule_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule" ADD CONSTRAINT "course_schedule_time_slot_id_fkey" FOREIGN KEY ("time_slot_id") REFERENCES "time_slot_range"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule" ADD CONSTRAINT "course_schedule_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "attribute_value"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule" ADD CONSTRAINT "course_schedule_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule" ADD CONSTRAINT "course_schedule_instructor_role_id_fkey" FOREIGN KEY ("instructor_role_id") REFERENCES "business_unit_instructor_roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule_customer_mapper" ADD CONSTRAINT "course_schedule_customer_mapper_course_schedule_id_fkey" FOREIGN KEY ("course_schedule_id") REFERENCES "course_schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule_customer_mapper" ADD CONSTRAINT "course_schedule_customer_mapper_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule_customer_mapper" ADD CONSTRAINT "course_schedule_customer_mapper_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule_customer_mapper" ADD CONSTRAINT "course_schedule_customer_mapper_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "course_enrollment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule_customer_mapper" ADD CONSTRAINT "course_schedule_customer_mapper_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "attribute_value"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_enrollment" ADD CONSTRAINT "course_enrollment_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_enrollment" ADD CONSTRAINT "course_enrollment_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_session" ADD CONSTRAINT "course_session_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_session" ADD CONSTRAINT "course_session_time_slot_id_fkey" FOREIGN KEY ("time_slot_id") REFERENCES "time_slot_range"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_session" ADD CONSTRAINT "course_session_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "attribute_value"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_session" ADD CONSTRAINT "course_session_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_pricing" ADD CONSTRAINT "course_pricing_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_pricing" ADD CONSTRAINT "course_pricing_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
