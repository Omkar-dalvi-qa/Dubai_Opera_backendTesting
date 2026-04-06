-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "has_calender_scheduler" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "has_movie_scheduler" BOOLEAN NOT NULL DEFAULT false;
