-- DropForeignKey
ALTER TABLE "course_schedule" DROP CONSTRAINT "course_schedule_instructor_id_fkey";

-- AlterTable
ALTER TABLE "course_schedule" ALTER COLUMN "instructor_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "course_schedule" ADD CONSTRAINT "course_schedule_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
