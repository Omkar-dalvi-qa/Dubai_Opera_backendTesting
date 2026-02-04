-- AlterTable
ALTER TABLE "business_unit" ADD COLUMN     "closing_hours" TIMESTAMP(3),
ADD COLUMN     "interval" INTEGER NOT NULL DEFAULT 15,
ADD COLUMN     "opening_hours" TIMESTAMP(3),
ADD COLUMN     "time_format_in_hrs" INTEGER NOT NULL DEFAULT 24;
