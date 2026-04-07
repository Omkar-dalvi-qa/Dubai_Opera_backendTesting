-- AlterTable
ALTER TABLE "product" ADD COLUMN     "event_seo_description" TEXT,
ADD COLUMN     "event_seo_image_alt_text" TEXT,
ADD COLUMN     "event_seo_image_url" TEXT,
ADD COLUMN     "event_seo_keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "event_seo_title" TEXT;
