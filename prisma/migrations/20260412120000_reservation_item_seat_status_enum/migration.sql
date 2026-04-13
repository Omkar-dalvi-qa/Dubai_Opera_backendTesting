-- CreateEnum
CREATE TYPE "reservation_item_seat_status" AS ENUM ('RESERVED', 'HOLD', 'SOLD');

-- AlterTable
ALTER TABLE "reservation_item" ADD COLUMN "seat_status" "reservation_item_seat_status";

-- Backfill from legacy booleans
UPDATE "reservation_item" SET "seat_status" = 'SOLD' WHERE "is_booked" = true;
UPDATE "reservation_item" SET "seat_status" = 'HOLD' WHERE "is_booked" = false AND "is_reserved" = true;

-- DropIndex
DROP INDEX IF EXISTS "reservation_item_schedule_id_is_reserved_idx";

-- AlterTable
ALTER TABLE "reservation_item" DROP COLUMN "is_booked";
ALTER TABLE "reservation_item" DROP COLUMN "is_reserved";

-- CreateIndex
CREATE INDEX "reservation_item_schedule_id_seat_status_idx" ON "reservation_item"("schedule_id", "seat_status");
