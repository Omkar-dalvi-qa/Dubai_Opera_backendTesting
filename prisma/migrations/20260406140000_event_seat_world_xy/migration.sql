-- AlterTable
ALTER TABLE "event_seat" ADD COLUMN "world_x" DOUBLE PRECISION,
ADD COLUMN "world_y" DOUBLE PRECISION;

-- CreateIndex
CREATE INDEX "event_seat_event_id_world_x_world_y_idx" ON "event_seat"("event_id", "world_x", "world_y");
