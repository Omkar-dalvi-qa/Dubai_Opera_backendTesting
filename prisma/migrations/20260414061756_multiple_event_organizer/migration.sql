/*
  Warnings:

  - You are about to drop the column `organiser_id` on the `product` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "product" DROP CONSTRAINT "product_organiser_id_fkey";

-- AlterTable
ALTER TABLE "product" DROP COLUMN "organiser_id";

-- CreateTable
CREATE TABLE "event_organiser" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "organiser_id" INTEGER NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_organiser_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "event_organiser" ADD CONSTRAINT "event_organiser_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_organiser" ADD CONSTRAINT "event_organiser_organiser_id_fkey" FOREIGN KEY ("organiser_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
