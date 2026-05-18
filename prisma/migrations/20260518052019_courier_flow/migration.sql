-- AlterTable
ALTER TABLE "addon" ADD COLUMN     "show_on_product_page" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "booking_record" ADD COLUMN     "det_barcode" TEXT;
