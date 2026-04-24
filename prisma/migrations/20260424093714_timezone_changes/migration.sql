-- AlterTable
ALTER TABLE "timezone" ADD COLUMN     "country_id" INTEGER;

-- AddForeignKey
ALTER TABLE "timezone" ADD CONSTRAINT "timezone_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE SET NULL ON UPDATE CASCADE;
