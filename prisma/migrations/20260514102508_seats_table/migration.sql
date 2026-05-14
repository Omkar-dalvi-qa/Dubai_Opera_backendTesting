-- CreateTable
CREATE TABLE "seats" (
    "id" SERIAL NOT NULL,
    "screen_layout_id" INTEGER NOT NULL,
    "row" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "col" INTEGER NOT NULL,
    "ticket_class_id" INTEGER NOT NULL,
    "status" INTEGER NOT NULL,
    "group_id" INTEGER NOT NULL,
    "reserve_type_id" INTEGER NOT NULL,
    "seat_id" TEXT NOT NULL,
    "Xposition" DOUBLE PRECISION NOT NULL,
    "Yposition" DOUBLE PRECISION NOT NULL,
    "rotation" INTEGER NOT NULL,
    "is_table_seat" BOOLEAN NOT NULL,
    "is_round" BOOLEAN NOT NULL,
    "sst_seat_type" TEXT NOT NULL,
    "zone_id" TEXT NOT NULL,
    "is_wheelchair" BOOLEAN NOT NULL,

    CONSTRAINT "seats_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "seats" ADD CONSTRAINT "seats_screen_layout_id_fkey" FOREIGN KEY ("screen_layout_id") REFERENCES "screen_layout"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seats" ADD CONSTRAINT "seats_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
