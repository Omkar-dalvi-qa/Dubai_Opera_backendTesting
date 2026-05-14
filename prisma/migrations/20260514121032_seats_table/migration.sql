-- CreateEnum
CREATE TYPE "seat_Status" AS ENUM ('HOLD', 'BOOKED', 'RESERVED', 'AVAILABLE', 'BLOCKED');

-- CreateEnum
CREATE TYPE "seat_type" AS ENUM ('NORMAL', 'WHEELCHAIR');

-- CreateTable
CREATE TABLE "seats" (
    "id" SERIAL NOT NULL,
    "screen_layout_id" INTEGER NOT NULL,
    "row" INTEGER,
    "name" TEXT,
    "col" INTEGER,
    "ticket_class_id" INTEGER,
    "status" INTEGER,
    "group_id" INTEGER,
    "reserve_type_id" INTEGER,
    "seat_id" TEXT NOT NULL,
    "Xposition" DOUBLE PRECISION,
    "Yposition" DOUBLE PRECISION,
    "rotation" INTEGER,
    "is_table_seat" BOOLEAN,
    "is_round" BOOLEAN,
    "zone_id" TEXT,
    "zone_name" TEXT,
    "gate_id" TEXT,
    "gate_name" TEXT,
    "seat_type" "seat_type" DEFAULT 'NORMAL',
    "area_id" TEXT,
    "area_name" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "seats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "layout_geometry" (
    "id" SERIAL NOT NULL,
    "type" TEXT NOT NULL,
    "geometry" JSONB,

    CONSTRAINT "layout_geometry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "seats_seat_id_idx" ON "seats"("seat_id");

-- AddForeignKey
ALTER TABLE "seats" ADD CONSTRAINT "seats_screen_layout_id_fkey" FOREIGN KEY ("screen_layout_id") REFERENCES "screen_layout"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seats" ADD CONSTRAINT "seats_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE SET NULL ON UPDATE CASCADE;
