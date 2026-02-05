-- DropIndex
DROP INDEX "course_session_instructor_id_idx";

-- CreateTable
CREATE TABLE "course_pricing" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "days_per_week" INTEGER NOT NULL,
    "price_card_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_pricing_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "course_pricing_product_id_idx" ON "course_pricing"("product_id");

-- CreateIndex
CREATE INDEX "course_pricing_price_card_id_idx" ON "course_pricing"("price_card_id");

-- CreateIndex
CREATE UNIQUE INDEX "course_pricing_product_id_days_per_week_is_deleted_key" ON "course_pricing"("product_id", "days_per_week", "is_deleted");

-- AddForeignKey
ALTER TABLE "course_pricing" ADD CONSTRAINT "course_pricing_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_pricing" ADD CONSTRAINT "course_pricing_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
