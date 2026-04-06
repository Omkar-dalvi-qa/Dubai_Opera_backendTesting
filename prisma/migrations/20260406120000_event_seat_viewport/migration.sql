-- CreateEnum
CREATE TYPE "event_seat_status" AS ENUM ('AVAILABLE', 'BOOKED', 'RESERVED');

-- CreateTable
CREATE TABLE "event_seat" (
    "id" SERIAL NOT NULL,
    "event_id" INTEGER NOT NULL,
    "row" INTEGER NOT NULL,
    "col" INTEGER NOT NULL,
    "status" "event_seat_status" NOT NULL DEFAULT 'AVAILABLE',
    "category" VARCHAR(128) NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_seat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "event_seat_event_id_row_col_key" ON "event_seat"("event_id", "row", "col");

-- CreateIndex (range scans: event_id + row/col)
CREATE INDEX "event_seat_event_id_row_col_idx" ON "event_seat"("event_id", "row", "col");

-- Example seed (uncomment and adjust):
-- INSERT INTO "event_seat" ("event_id","row","col","status","category","updated_at")
-- SELECT 1, r, c, 'AVAILABLE', 'standard', NOW()
-- FROM generate_series(0, 99) AS r, generate_series(0, 49) AS c;
