-- Add event organiser arrays to reservation_item and booking_record
ALTER TABLE "reservation_item"
ADD COLUMN "event_organiser_id" INTEGER[] DEFAULT '{}',
ADD COLUMN "event_organiser_name" TEXT[] DEFAULT '{}';

ALTER TABLE "booking_record"
ADD COLUMN "event_organiser_id" INTEGER[] DEFAULT '{}',
ADD COLUMN "event_organiser_name" TEXT[] DEFAULT '{}',
ADD COLUMN "event_thumbnail_url" TEXT;
