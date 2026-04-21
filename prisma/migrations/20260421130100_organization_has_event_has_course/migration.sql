-- AlterTable
ALTER TABLE "organization" ADD COLUMN "has_event" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "organization" ADD COLUMN "has_course" BOOLEAN NOT NULL DEFAULT false;
