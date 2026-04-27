ALTER TABLE "reservation"
ADD COLUMN "gift_card_applied" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "gift_card_amount" DECIMAL(10, 2) NOT NULL DEFAULT 0.00;

