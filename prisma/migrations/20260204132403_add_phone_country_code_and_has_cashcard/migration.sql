-- AlterTable
ALTER TABLE "business_unit" ADD COLUMN     "has_cashcard" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "distributor" ADD COLUMN     "phone_country_code" TEXT;
