-- AlterTable
ALTER TABLE "reservation" ADD COLUMN     "presenter_id" INTEGER;

-- AlterTable
ALTER TABLE "transaction_master" ADD COLUMN     "presenter_id" INTEGER;

-- CreateTable
CREATE TABLE "product_event_presenter" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "presenter_id" INTEGER NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_event_presenter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_presenter" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "image_url" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_presenter_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "product_event_presenter_presenter_id_idx" ON "product_event_presenter"("presenter_id");

-- CreateIndex
CREATE INDEX "product_event_presenter_product_id_idx" ON "product_event_presenter"("product_id");

-- AddForeignKey
ALTER TABLE "product_event_presenter" ADD CONSTRAINT "product_event_presenter_presenter_id_fkey" FOREIGN KEY ("presenter_id") REFERENCES "event_presenter"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_event_presenter" ADD CONSTRAINT "product_event_presenter_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_presenter_id_fkey" FOREIGN KEY ("presenter_id") REFERENCES "event_presenter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_master" ADD CONSTRAINT "transaction_master_presenter_id_fkey" FOREIGN KEY ("presenter_id") REFERENCES "event_presenter"("id") ON DELETE SET NULL ON UPDATE CASCADE;
