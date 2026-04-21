ALTER TABLE "business_unit"
ADD COLUMN "is_paylater_allowed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "paymentlink_expire_in_hours" INTEGER NOT NULL DEFAULT 24;
