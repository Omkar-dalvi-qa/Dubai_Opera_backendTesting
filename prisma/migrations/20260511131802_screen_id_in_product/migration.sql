-- AlterTable
ALTER TABLE "product" ADD COLUMN     "screen_id" INTEGER;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_screen_id_fkey" FOREIGN KEY ("screen_id") REFERENCES "screen"("id") ON DELETE SET NULL ON UPDATE CASCADE;
