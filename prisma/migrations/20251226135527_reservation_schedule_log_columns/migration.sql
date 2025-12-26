-- AlterTable
ALTER TABLE "reservation_item" ADD COLUMN     "date" TIMESTAMP(3),
ADD COLUMN     "end_time" TEXT,
ADD COLUMN     "start_time" TEXT;
