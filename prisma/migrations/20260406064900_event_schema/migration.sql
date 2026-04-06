-- AlterEnum
ALTER TYPE "product_type" ADD VALUE 'EVENT';

-- AlterTable
ALTER TABLE "product" ADD COLUMN     "is_grouping" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_seat_booking_enabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "screen" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "business_unit_id" INTEGER NOT NULL,
    "location_id" INTEGER NOT NULL,
    "sub_location_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "active_screen_layout_id" INTEGER,

    CONSTRAINT "screen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "screen_layout" (
    "id" SERIAL NOT NULL,
    "screen_id" INTEGER NOT NULL,
    "label" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_draft" BOOLEAN NOT NULL DEFAULT true,
    "published_at" TIMESTAMP(3),
    "sl_row_num_tot" INTEGER NOT NULL DEFAULT 0,
    "sl_col_num_tot" INTEGER NOT NULL DEFAULT 0,
    "layout_seats" JSONB,
    "screen_meta_data" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "screen_layout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seat_layout" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "business_unit_id" INTEGER NOT NULL,
    "location_id" INTEGER NOT NULL,
    "sub_location_id" INTEGER,
    "layout_seats" JSONB,
    "screen_meta_data" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "seat_layout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_config" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "time_slot_id" INTEGER NOT NULL,
    "price_card_id" INTEGER NOT NULL,
    "layout_id" INTEGER,
    "schedule_id" INTEGER,
    "capacity" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_config_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "screen_active_screen_layout_id_key" ON "screen"("active_screen_layout_id");

-- CreateIndex
CREATE INDEX "screen_location_id_idx" ON "screen"("location_id");

-- CreateIndex
CREATE INDEX "screen_sub_location_id_idx" ON "screen"("sub_location_id");

-- CreateIndex
CREATE INDEX "screen_business_unit_id_idx" ON "screen"("business_unit_id");

-- CreateIndex
CREATE INDEX "screen_layout_screen_id_idx" ON "screen_layout"("screen_id");

-- CreateIndex
CREATE INDEX "screen_layout_screen_id_sort_order_idx" ON "screen_layout"("screen_id", "sort_order");

-- CreateIndex
CREATE INDEX "screen_layout_screen_id_is_draft_idx" ON "screen_layout"("screen_id", "is_draft");

-- CreateIndex
CREATE INDEX "seat_layout_name_idx" ON "seat_layout"("name");

-- CreateIndex
CREATE UNIQUE INDEX "seat_layout_name_is_deleted_key" ON "seat_layout"("name", "is_deleted");

-- CreateIndex
CREATE INDEX "event_config_product_id_idx" ON "event_config"("product_id");

-- CreateIndex
CREATE INDEX "event_config_time_slot_id_idx" ON "event_config"("time_slot_id");

-- CreateIndex
CREATE INDEX "event_config_price_card_id_idx" ON "event_config"("price_card_id");

-- CreateIndex
CREATE UNIQUE INDEX "event_config_product_id_date_time_slot_id_is_deleted_key" ON "event_config"("product_id", "date", "time_slot_id", "is_deleted");

-- AddForeignKey
ALTER TABLE "screen" ADD CONSTRAINT "screen_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "screen" ADD CONSTRAINT "screen_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "screen" ADD CONSTRAINT "screen_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "screen" ADD CONSTRAINT "screen_active_screen_layout_id_fkey" FOREIGN KEY ("active_screen_layout_id") REFERENCES "screen_layout"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "screen_layout" ADD CONSTRAINT "screen_layout_screen_id_fkey" FOREIGN KEY ("screen_id") REFERENCES "screen"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_layout" ADD CONSTRAINT "seat_layout_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_layout" ADD CONSTRAINT "seat_layout_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_layout" ADD CONSTRAINT "seat_layout_sub_location_id_fkey" FOREIGN KEY ("sub_location_id") REFERENCES "sub_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_config" ADD CONSTRAINT "event_config_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_config" ADD CONSTRAINT "event_config_time_slot_id_fkey" FOREIGN KEY ("time_slot_id") REFERENCES "time_slot_range"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_config" ADD CONSTRAINT "event_config_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_config" ADD CONSTRAINT "event_config_layout_id_fkey" FOREIGN KEY ("layout_id") REFERENCES "seat_layout"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_config" ADD CONSTRAINT "event_config_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE SET NULL ON UPDATE CASCADE;
