/*
  Warnings:

  - You are about to drop the column `code` on the `device` table. All the data in the column will be lost.
  - You are about to drop the column `color_supported` on the `device` table. All the data in the column will be lost.
  - You are about to drop the column `config` on the `device` table. All the data in the column will be lost.
  - You are about to drop the column `device_type_id` on the `device` table. All the data in the column will be lost.
  - You are about to drop the column `dpi` on the `device` table. All the data in the column will be lost.
  - You are about to drop the column `max_scan_dpi` on the `device` table. All the data in the column will be lost.
  - You are about to drop the column `model_number` on the `device` table. All the data in the column will be lost.
  - You are about to drop the column `paper_width_mm` on the `device` table. All the data in the column will be lost.
  - You are about to drop the column `scan_color` on the `device` table. All the data in the column will be lost.
  - You are about to drop the column `scan_mode` on the `device` table. All the data in the column will be lost.
  - You are about to drop the column `supports_print` on the `device` table. All the data in the column will be lost.
  - You are about to drop the column `supports_scan` on the `device` table. All the data in the column will be lost.
  - You are about to drop the column `vendor` on the `device` table. All the data in the column will be lost.
  - You are about to drop the column `api_key` on the `terminal` table. All the data in the column will be lost.
  - You are about to drop the column `configuration` on the `terminal` table. All the data in the column will be lost.
  - You are about to drop the column `created_by` on the `terminal` table. All the data in the column will be lost.
  - You are about to drop the column `last_sync_at` on the `terminal` table. All the data in the column will be lost.
  - You are about to drop the column `serial_number` on the `terminal` table. All the data in the column will be lost.
  - You are about to drop the column `status` on the `terminal` table. All the data in the column will be lost.
  - You are about to drop the column `updated_by` on the `terminal` table. All the data in the column will be lost.
  - You are about to drop the `device_type` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `terminal_devices` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[manufacturer,model,is_deleted]` on the table `device` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `connection_type` to the `device` table without a default value. This is not possible if the table is not empty.
  - Added the required column `device_category` to the `device` table without a default value. This is not possible if the table is not empty.
  - Added the required column `device_type` to the `device` table without a default value. This is not possible if the table is not empty.
  - Added the required column `manufacturer` to the `device` table without a default value. This is not possible if the table is not empty.
  - Added the required column `model` to the `device` table without a default value. This is not possible if the table is not empty.
  - Added the required column `organization_id` to the `device` table without a default value. This is not possible if the table is not empty.
  - Made the column `name` on table `device` required. This step will fail if there are existing NULL values in that column.
  - Added the required column `business_unit_id` to the `terminal` table without a default value. This is not possible if the table is not empty.
  - Added the required column `terminal_type` to the `terminal` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "terminal_type" AS ENUM ('POS', 'KIOSK');

-- CreateEnum
CREATE TYPE "DeviceStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'MAINTENANCE', 'FAULTY', 'RETIRED');

-- CreateEnum
CREATE TYPE "CommandType" AS ENUM ('SHOW_LABEL', 'SHOW_DEBUG_INFO', 'REBOOT', 'SHUTDOWN', 'UPDATE_FIRMWARE', 'UPDATE_DRIVER', 'CLEAR_CACHE', 'GET_STATUS', 'GET_DEVICE_INFO', 'GET_DEVICE_LOG');

-- CreateEnum
CREATE TYPE "CommandStatus" AS ENUM ('PENDING', 'SUCCESS', 'FAILED', 'TIMEOUT', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DeviceCategory" AS ENUM ('INPUT', 'OUTPUT', 'PAYMENT', 'CASH', 'SECURITY', 'DISPLAY', 'OTHER');

-- CreateEnum
CREATE TYPE "DeviceType" AS ENUM ('BARCODE_SCANNER', 'QR_SCANNER', 'RFID_READER', 'MSR_READER', 'RECEIPT_PRINTER', 'TICKET_PRINTER', 'CASH_DRAWER', 'PAYMENT_TERMINAL', 'PIN_PAD', 'NFC_READER', 'CUSTOMER_DISPLAY', 'OTHER');

-- CreateEnum
CREATE TYPE "DeviceConnectionType" AS ENUM ('USB', 'SERIAL', 'ETHERNET', 'BLUETOOTH', 'WIFI', 'RJ11', 'RJ12', 'HDMI', 'DISPLAY_PORT');

-- DropForeignKey
ALTER TABLE "device" DROP CONSTRAINT "device_device_type_id_fkey";

-- DropForeignKey
ALTER TABLE "terminal" DROP CONSTRAINT "terminal_sub_location_id_fkey";

-- DropForeignKey
ALTER TABLE "terminal_devices" DROP CONSTRAINT "terminal_devices_device_id_fkey";

-- DropForeignKey
ALTER TABLE "terminal_devices" DROP CONSTRAINT "terminal_devices_device_type_id_fkey";

-- DropForeignKey
ALTER TABLE "terminal_devices" DROP CONSTRAINT "terminal_devices_terminal_id_fkey";

-- DropIndex
DROP INDEX "device_code_key";

-- DropIndex
DROP INDEX "terminal_api_key_key";

-- DropIndex
DROP INDEX "terminal_code_idx";

-- DropIndex
DROP INDEX "terminal_serial_number_key";

-- DropIndex
DROP INDEX "terminal_status_idx";

-- DropIndex
DROP INDEX "terminal_sub_location_id_idx";

-- AlterTable
ALTER TABLE "device" DROP COLUMN "code",
DROP COLUMN "color_supported",
DROP COLUMN "config",
DROP COLUMN "device_type_id",
DROP COLUMN "dpi",
DROP COLUMN "max_scan_dpi",
DROP COLUMN "model_number",
DROP COLUMN "paper_width_mm",
DROP COLUMN "scan_color",
DROP COLUMN "scan_mode",
DROP COLUMN "supports_print",
DROP COLUMN "supports_scan",
DROP COLUMN "vendor",
ADD COLUMN     "connection_type" "DeviceConnectionType" NOT NULL,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "device_category" "DeviceCategory" NOT NULL,
ADD COLUMN     "device_type" "DeviceType" NOT NULL,
ADD COLUMN     "is_portable" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "manufacturer" TEXT NOT NULL,
ADD COLUMN     "model" TEXT NOT NULL,
ADD COLUMN     "organization_id" INTEGER NOT NULL,
ADD COLUMN     "specifications" JSONB,
ALTER COLUMN "name" SET NOT NULL;

-- AlterTable
ALTER TABLE "terminal" DROP COLUMN "api_key",
DROP COLUMN "configuration",
DROP COLUMN "created_by",
DROP COLUMN "last_sync_at",
DROP COLUMN "serial_number",
DROP COLUMN "status",
DROP COLUMN "updated_by",
ADD COLUMN     "business_unit_id" INTEGER NOT NULL,
ADD COLUMN     "location_id" INTEGER,
ADD COLUMN     "user_id" INTEGER,
ALTER COLUMN "sub_location_id" DROP NOT NULL,
DROP COLUMN "terminal_type",
ADD COLUMN     "terminal_type" "terminal_type" NOT NULL;

-- DropTable
DROP TABLE "device_type";

-- DropTable
DROP TABLE "terminal_devices";

-- CreateTable
CREATE TABLE "terminal_device" (
    "id" SERIAL NOT NULL,
    "terminal_id" INTEGER NOT NULL,
    "device_id" INTEGER NOT NULL,
    "device_code" TEXT NOT NULL,
    "serial_number" TEXT,
    "ip_address" TEXT,
    "mac_address" TEXT,
    "firmware_version" TEXT,
    "driver_version" TEXT,
    "status" "DeviceStatus" NOT NULL DEFAULT 'ACTIVE',
    "installation_date" TIMESTAMP(3),
    "purchase_date" TIMESTAMP(3),
    "warranty_expiry" TIMESTAMP(3),

    CONSTRAINT "terminal_device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "terminal_commands" (
    "id" SERIAL NOT NULL,
    "terminal_id" INTEGER NOT NULL,
    "command_type" "CommandType" NOT NULL,
    "command_payload" JSONB,
    "response_payload" JSONB,
    "response_code" TEXT,
    "response_message" TEXT,
    "status" "CommandStatus" NOT NULL DEFAULT 'PENDING',
    "logged_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "terminal_commands_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "terminal_device_device_code_key" ON "terminal_device"("device_code");

-- CreateIndex
CREATE UNIQUE INDEX "terminal_device_serial_number_key" ON "terminal_device"("serial_number");

-- CreateIndex
CREATE UNIQUE INDEX "device_manufacturer_model_is_deleted_key" ON "device"("manufacturer", "model", "is_deleted");

-- AddForeignKey
ALTER TABLE "terminal" ADD CONSTRAINT "terminal_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terminal" ADD CONSTRAINT "terminal_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terminal" ADD CONSTRAINT "terminal_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terminal_device" ADD CONSTRAINT "terminal_device_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terminal_device" ADD CONSTRAINT "terminal_device_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "device"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terminal_commands" ADD CONSTRAINT "terminal_commands_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device" ADD CONSTRAINT "device_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
