-- AlterTable
ALTER TABLE "course_session" ADD COLUMN     "excluded_dates" TIMESTAMP(3)[] DEFAULT ARRAY[]::TIMESTAMP(3)[];
