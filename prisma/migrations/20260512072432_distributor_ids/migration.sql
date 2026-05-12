-- AlterTable
ALTER TABLE "content_template" ADD COLUMN     "image_url" VARCHAR(255);

-- AlterTable
ALTER TABLE "event_pricing_sale_channel" ADD COLUMN     "distributor_ids" INTEGER[];
