-- AlterTable
ALTER TABLE "location" ADD COLUMN     "phone_country_code" TEXT;

-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "phone_country_code" TEXT;

-- AlterTable
ALTER TABLE "sub_location" ADD COLUMN     "phone_country_code" TEXT;
