-- AlterTable
ALTER TABLE "product" ADD COLUMN     "days_of_week" TEXT[] DEFAULT ARRAY[]::TEXT[];
