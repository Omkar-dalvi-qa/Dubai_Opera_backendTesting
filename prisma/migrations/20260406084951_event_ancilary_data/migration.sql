-- CreateEnum
CREATE TYPE "CastAndCrewType" AS ENUM ('SPONSORS', 'ORGANIZERS', 'PARTNERS', 'CAST', 'CREW');

-- AlterTable
ALTER TABLE "product" ADD COLUMN     "event_cast_and_crew_description" TEXT,
ADD COLUMN     "event_dress_code_description" TEXT,
ADD COLUMN     "event_dress_code_image_url" TEXT,
ADD COLUMN     "event_terms_and_conditions" TEXT,
ADD COLUMN     "event_timeline_heading" TEXT,
ADD COLUMN     "event_timeline_subheading" TEXT;

-- CreateTable
CREATE TABLE "cast_and_crew" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "stage_name" TEXT,
    "description" TEXT,
    "image_url" TEXT,
    "type" "CastAndCrewType" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cast_and_crew_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_cast_and_crew" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "cast_and_crew_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_cast_and_crew_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_timeline" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "duration" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_timeline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_gallery" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "image_url" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_gallery_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cast_and_crew_type_idx" ON "cast_and_crew"("type");

-- CreateIndex
CREATE INDEX "event_cast_and_crew_product_id_idx" ON "event_cast_and_crew"("product_id");

-- CreateIndex
CREATE INDEX "event_cast_and_crew_cast_and_crew_id_idx" ON "event_cast_and_crew"("cast_and_crew_id");

-- CreateIndex
CREATE INDEX "event_timeline_product_id_idx" ON "event_timeline"("product_id");

-- CreateIndex
CREATE INDEX "event_gallery_product_id_idx" ON "event_gallery"("product_id");

-- AddForeignKey
ALTER TABLE "event_cast_and_crew" ADD CONSTRAINT "event_cast_and_crew_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_cast_and_crew" ADD CONSTRAINT "event_cast_and_crew_cast_and_crew_id_fkey" FOREIGN KEY ("cast_and_crew_id") REFERENCES "cast_and_crew"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_timeline" ADD CONSTRAINT "event_timeline_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_gallery" ADD CONSTRAINT "event_gallery_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
