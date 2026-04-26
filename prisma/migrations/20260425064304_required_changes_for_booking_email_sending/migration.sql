-- AlterTable
ALTER TABLE "booking_record" ADD COLUMN     "event_organiser_id" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
ADD COLUMN     "event_organiser_name" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "event_thumbnail_url" TEXT;

-- AlterTable
ALTER TABLE "reservation_item" ADD COLUMN     "event_organiser_id" INTEGER[],
ADD COLUMN     "event_organiser_name" TEXT[];

-- AlterTable
ALTER TABLE "transaction_master" ADD COLUMN     "email_sent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "receipt_pdf_url" TEXT,
ADD COLUMN     "ticket_pdf_url" TEXT[] DEFAULT ARRAY[]::TEXT[];
