-- AlterTable
ALTER TABLE "course_schedule" ADD COLUMN     "is_booked" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "shift_end_time" TIMESTAMP(3),
ADD COLUMN     "shift_start_time" TIMESTAMP(3);
