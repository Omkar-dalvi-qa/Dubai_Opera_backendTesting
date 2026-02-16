-- CreateEnum
CREATE TYPE "pricing_type" AS ENUM ('PER_MINUTE', 'PER_HOUR', 'FIXED');

-- AlterEnum
ALTER TYPE "product_type" ADD VALUE 'PRIVATE_SESSION';

-- AlterTable
ALTER TABLE "product" ADD COLUMN     "private_sessions" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "reservation_item" ADD COLUMN     "linked_product_id" INTEGER,
ADD COLUMN     "private_session_config_id" INTEGER,
ADD COLUMN     "private_session_display_name" TEXT,
ADD COLUMN     "private_session_slots" JSONB;

-- CreateTable
CREATE TABLE "private_session_config" (
    "id" SERIAL NOT NULL,
    "parent_product_id" INTEGER NOT NULL,
    "linked_product_id" INTEGER,
    "price_card_id" INTEGER NOT NULL,
    "pricing_type" "pricing_type" NOT NULL,
    "min_duration" INTEGER,
    "max_duration" INTEGER,
    "min_enrollment" INTEGER NOT NULL DEFAULT 1,
    "max_enrollment" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "instructor_id" INTEGER,
    "attribute_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "private_session_config_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "private_session_config" ADD CONSTRAINT "private_session_config_parent_product_id_fkey" FOREIGN KEY ("parent_product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "private_session_config" ADD CONSTRAINT "private_session_config_linked_product_id_fkey" FOREIGN KEY ("linked_product_id") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "private_session_config" ADD CONSTRAINT "private_session_config_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "private_session_config" ADD CONSTRAINT "private_session_config_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "private_session_config" ADD CONSTRAINT "private_session_config_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "attribute_value"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item" ADD CONSTRAINT "reservation_item_linked_product_id_fkey" FOREIGN KEY ("linked_product_id") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation_item" ADD CONSTRAINT "reservation_item_private_session_config_id_fkey" FOREIGN KEY ("private_session_config_id") REFERENCES "private_session_config"("id") ON DELETE SET NULL ON UPDATE CASCADE;
