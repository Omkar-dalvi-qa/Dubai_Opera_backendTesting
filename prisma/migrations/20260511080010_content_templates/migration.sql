-- CreateEnum
CREATE TYPE "CONTENT_TYPE" AS ENUM ('EVENT_TERMS_CONDITIONS', 'EVENT_DRESS_CODE');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "product_status" ADD VALUE 'OPEN_TO_SALE';
ALTER TYPE "product_status" ADD VALUE 'SALE_OPENING_SOON';

-- AlterTable
ALTER TABLE "product" ADD COLUMN     "event_season_id" INTEGER;

-- CreateTable
CREATE TABLE "content_template" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "content_body" TEXT NOT NULL,
    "content_type" "CONTENT_TYPE" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "content_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_season" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(128) NOT NULL,
    "description" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_season_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_event_season_id_fkey" FOREIGN KEY ("event_season_id") REFERENCES "event_season"("id") ON DELETE SET NULL ON UPDATE CASCADE;
