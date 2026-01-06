-- AlterTable
ALTER TABLE "product_image" ADD COLUMN     "image_set_id" INTEGER;

-- AddForeignKey
ALTER TABLE "product_image" ADD CONSTRAINT "product_image_image_set_id_fkey" FOREIGN KEY ("image_set_id") REFERENCES "image_set"("id") ON DELETE SET NULL ON UPDATE CASCADE;
