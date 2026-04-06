-- AlterTable
ALTER TABLE "event_seat" ADD COLUMN "seat_label" VARCHAR(64),
ADD COLUMN "is_round" BOOLEAN NOT NULL DEFAULT false;
