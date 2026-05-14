-- CreateEnum
CREATE TYPE "EventPricingCompTicket" AS ENUM ('REGULAR', 'DISCOUNTED', 'COMPLIMENTRY');

-- AlterTable
ALTER TABLE "event_pricing" ADD COLUMN     "pricing_tag" "EventPricingCompTicket" NOT NULL DEFAULT 'REGULAR';
