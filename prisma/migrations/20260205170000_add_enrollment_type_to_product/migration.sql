-- CreateEnum
CREATE TYPE "enrollment_type" AS ENUM ('WEEKLY', 'DATE_BASED', 'SESSION_BASED');

-- AlterTable
ALTER TABLE "product" ADD COLUMN "enrollment_type" "enrollment_type";

