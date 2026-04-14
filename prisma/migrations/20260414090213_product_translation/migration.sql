-- CreateTable
CREATE TABLE "product_translation" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "language_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "short_description" TEXT,
    "event_terms_and_conditions" TEXT,
    "event_dress_code_description" TEXT,
    "event_timeline_heading" TEXT,
    "event_timeline_subheading" TEXT,
    "event_cast_and_crew_description" TEXT,
    "event_thumbnail_url" TEXT,
    "event_media_url" TEXT,
    "event_seo_title" TEXT,
    "event_seo_description" TEXT,
    "event_seo_keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "event_seo_image_url" TEXT,
    "event_seo_image_alt_text" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_translation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "product_translation_product_id_language_id_key" ON "product_translation"("product_id", "language_id");

-- AddForeignKey
ALTER TABLE "product_translation" ADD CONSTRAINT "product_translation_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_translation" ADD CONSTRAINT "product_translation_language_id_fkey" FOREIGN KEY ("language_id") REFERENCES "languages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
