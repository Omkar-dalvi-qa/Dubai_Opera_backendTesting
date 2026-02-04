/*
  Warnings:

  - You are about to drop the column `phone_country_code` on the `distributor` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "distributor" DROP COLUMN "phone_country_code",
ADD COLUMN     "contact_phone_country_code" TEXT;
