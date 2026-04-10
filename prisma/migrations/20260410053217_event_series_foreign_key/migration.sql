-- AlterTable
ALTER TABLE "product" ADD COLUMN     "event_series_id" INTEGER;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_event_series_id_fkey" FOREIGN KEY ("event_series_id") REFERENCES "event_series"("id") ON DELETE SET NULL ON UPDATE CASCADE;
