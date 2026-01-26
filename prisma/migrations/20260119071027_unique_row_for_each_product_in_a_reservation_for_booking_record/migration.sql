/*
  Warnings:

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
  - Added the required column `product_id` to the `booking_record` table without a default value. This is not possible if the table is not empty.
  - Added the required column `product_name` to the `booking_record` table without a default value. This is not possible if the table is not empty.
  - Added the required column `quantity` to the `booking_record` table without a default value. This is not possible if the table is not empty.
  - Added the required column `reservation_item_id` to the `booking_record` table without a default value. This is not possible if the table is not empty.
  - Added the required column `total_price` to the `booking_record` table without a default value. This is not possible if the table is not empty.
  - Added the required column `unit_price` to the `booking_record` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "booking_record" DROP COLUMN "item_addon_amounts",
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
ADD COLUMN     "product_category" TEXT,
ADD COLUMN     "product_id" INTEGER NOT NULL,
ADD COLUMN     "product_name" TEXT NOT NULL,
ADD COLUMN     "product_sku" TEXT,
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
