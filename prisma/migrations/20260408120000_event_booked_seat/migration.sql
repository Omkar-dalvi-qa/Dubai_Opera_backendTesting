-- CreateTable
CREATE TABLE "event_booked_seat" (
    "id" SERIAL NOT NULL,
    "schedule_id" INTEGER NOT NULL,
    "reservation_id" INTEGER NOT NULL,
    "seat_chart_id" VARCHAR(128),
    "zone_id" VARCHAR(128),
    "seat_zone" VARCHAR(128),
    "seat_row" VARCHAR(32) NOT NULL,
    "seat_number" VARCHAR(64) NOT NULL,
    "seat_class_id" INTEGER,
    "is_booked" BOOLEAN NOT NULL DEFAULT false,
    "is_reserved" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_booked_seat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "event_booked_seat_schedule_id_idx" ON "event_booked_seat"("schedule_id");
CREATE INDEX "event_booked_seat_reservation_id_idx" ON "event_booked_seat"("reservation_id");
CREATE INDEX "event_booked_seat_schedule_id_is_reserved_idx" ON "event_booked_seat"("schedule_id", "is_reserved");
CREATE INDEX "event_booked_seat_seat_chart_id_idx" ON "event_booked_seat"("seat_chart_id");

-- CreateIndex
CREATE UNIQUE INDEX "event_booked_seat_schedule_id_seat_chart_id_zone_id_seat_row_seat_number_key"
ON "event_booked_seat"("schedule_id", "seat_chart_id", "zone_id", "seat_row", "seat_number");

-- AddForeignKey
ALTER TABLE "event_booked_seat"
ADD CONSTRAINT "event_booked_seat_schedule_id_fkey"
FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_booked_seat"
ADD CONSTRAINT "event_booked_seat_reservation_id_fkey"
FOREIGN KEY ("reservation_id") REFERENCES "reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

