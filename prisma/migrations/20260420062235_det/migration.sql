/*
  Warnings:

  - You are about to drop the `det_event_price_category` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "det_event_price_category" DROP CONSTRAINT "det_event_price_category_event_id_fkey";

-- DropForeignKey
ALTER TABLE "det_event_price_category" DROP CONSTRAINT "det_event_price_category_ticket_class_id_fkey";

-- DropTable
DROP TABLE "det_event_price_category";

-- CreateTable
CREATE TABLE "det_venue" (
    "id" SERIAL NOT NULL,
    "venue_code" TEXT NOT NULL,
    "name" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "det_venue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "det_event_category" (
    "id" SERIAL NOT NULL,
    "event_id" INTEGER NOT NULL,
    "det_category_id" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "ticket_class_id" INTEGER,
    "max_qty_per_transaction" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "det_event_category_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "det_event_category" ADD CONSTRAINT "det_event_category_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "det_event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "det_event_category" ADD CONSTRAINT "det_event_category_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE SET NULL ON UPDATE CASCADE;
