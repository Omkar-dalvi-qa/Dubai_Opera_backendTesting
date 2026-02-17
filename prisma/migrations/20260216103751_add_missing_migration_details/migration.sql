/*
  Warnings:

  - The values [INPUT,OUTPUT,PAYMENT,CASH,SECURITY,DISPLAY,OTHER] on the enum `DeviceCategory` will be removed. If these variants are still used in the database, this will fail.
  - The values [HDMI,DISPLAY_PORT] on the enum `DeviceConnectionType` will be removed. If these variants are still used in the database, this will fail.
  - The values [TICKET_PRINTER,CASH_DRAWER,PAYMENT_TERMINAL,PIN_PAD,NFC_READER,CUSTOMER_DISPLAY,OTHER] on the enum `DeviceType` will be removed. If these variants are still used in the database, this will fail.
  - Added the required column `updated_at` to the `terminal_device` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "Sdk" AS ENUM ('EPSON_TM', 'STAR');

-- AlterEnum
ALTER TYPE "CommandType" ADD VALUE 'REFRESH_DEVICE_LIST';

-- AlterEnum
BEGIN;
CREATE TYPE "DeviceCategory_new" AS ENUM ('PRINTER', 'SCANNER');
ALTER TABLE "device" ALTER COLUMN "device_category" TYPE "DeviceCategory_new" USING ("device_category"::text::"DeviceCategory_new");
ALTER TYPE "DeviceCategory" RENAME TO "DeviceCategory_old";
ALTER TYPE "DeviceCategory_new" RENAME TO "DeviceCategory";
DROP TYPE "public"."DeviceCategory_old";
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "DeviceConnectionType_new" AS ENUM ('USB', 'SERIAL', 'ETHERNET', 'BLUETOOTH', 'WIFI', 'RJ11', 'RJ12');
ALTER TABLE "device" ALTER COLUMN "connection_type" TYPE "DeviceConnectionType_new" USING ("connection_type"::text::"DeviceConnectionType_new");
ALTER TYPE "DeviceConnectionType" RENAME TO "DeviceConnectionType_old";
ALTER TYPE "DeviceConnectionType_new" RENAME TO "DeviceConnectionType";
DROP TYPE "public"."DeviceConnectionType_old";
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "DeviceType_new" AS ENUM ('RECEIPT_PRINTER', 'BARCODE_SCANNER', 'QR_SCANNER', 'RFID_READER', 'MSR_READER');
ALTER TABLE "device" ALTER COLUMN "device_type" TYPE "DeviceType_new" USING ("device_type"::text::"DeviceType_new");
ALTER TYPE "DeviceType" RENAME TO "DeviceType_old";
ALTER TYPE "DeviceType_new" RENAME TO "DeviceType";
DROP TYPE "public"."DeviceType_old";
COMMIT;

-- AlterTable
ALTER TABLE "device" ADD COLUMN     "sdk" "Sdk";

-- AlterTable
ALTER TABLE "terminal_device" ADD COLUMN     "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL;
