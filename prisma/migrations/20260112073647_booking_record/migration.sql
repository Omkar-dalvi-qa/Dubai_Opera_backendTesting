-- CreateTable
CREATE TABLE "booking_record" (
    "id" SERIAL NOT NULL,
    "reservation_id" INTEGER NOT NULL,
    "transaction_id" INTEGER,
    "organization_id" INTEGER NOT NULL,
    "organization_name" TEXT,
    "business_unit_id" INTEGER,
    "business_unit_name" TEXT,
    "location_id" INTEGER,
    "location_name" TEXT,
    "sub_location_id" INTEGER,
    "sub_location_name" TEXT,
    "customer_id" INTEGER,
    "customer_name" TEXT,
    "customer_email" TEXT,
    "customer_phone" TEXT,
    "user_id" INTEGER,
    "user_name" TEXT,
    "user_email" TEXT,
    "user_username" TEXT,
    "terminal_id" INTEGER,
    "terminal_name" TEXT,
    "terminal_code" TEXT,
    "terminal_type" TEXT,
    "product_ids" INTEGER[],
    "product_names" TEXT[],
    "product_skus" TEXT[],
    "product_types" TEXT[],
    "product_categories" TEXT[],
    "schedule_ids" INTEGER[],
    "schedule_dates" TIMESTAMP(3)[],
    "schedule_days_of_week" TEXT[],
    "schedule_start_times" TIMESTAMP(3)[],
    "schedule_end_times" TIMESTAMP(3)[],
    "ticket_class_ids" INTEGER[],
    "ticket_class_names" TEXT[],
    "ticket_type_ids" INTEGER[],
    "ticket_type_names" TEXT[],
    "seat_ids" INTEGER[],
    "seat_names" TEXT[],
    "seat_numbers" TEXT[],
    "sub_total" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "tax_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "discount_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "addon_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "grand_total" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "item_quantities" INTEGER[],
    "item_unit_prices" DECIMAL(10,2)[],
    "item_total_prices" DECIMAL(10,2)[],
    "item_addon_amounts" DECIMAL(10,2)[],
    "item_tax_amounts" DECIMAL(10,2)[],
    "addon_ids" INTEGER[],
    "addon_names" TEXT[],
    "addon_quantities" INTEGER[],
    "addon_unit_prices" DECIMAL(10,2)[],
    "addon_total_prices" DECIMAL(10,2)[],
    "tax_type_ids" INTEGER[],
    "tax_type_names" TEXT[],
    "tax_natures" TEXT[],
    "tax_values" DECIMAL(10,2)[],
    "tax_amounts" DECIMAL(10,2)[],
    "payment_mode_id" INTEGER,
    "payment_mode_name" TEXT,
    "payment_mode_code" TEXT,
    "payment_status" TEXT,
    "payment_date" TIMESTAMP(3),
    "payment_reference_numbers" TEXT[],
    "payment_amounts" DECIMAL(10,2)[],
    "payment_gateway_names" TEXT[],
    "payment_gateway_transaction_ids" TEXT[],
    "currency_id" INTEGER,
    "currency_name" TEXT,
    "currency_code" TEXT,
    "currency_symbol" TEXT,
    "voucher_id" INTEGER,
    "voucher_code" TEXT,
    "voucher_name" TEXT,
    "voucher_type" TEXT,
    "discount_type" TEXT,
    "discount_code" TEXT,
    "offer_applied" BOOLEAN NOT NULL DEFAULT false,
    "offer_discount_amount" DECIMAL(10,2),
    "source" TEXT,
    "external_distributor_id" INTEGER,
    "external_distributor_name" TEXT,
    "sale_channel_id" INTEGER,
    "sale_channel_name" TEXT,
    "sale_channel_code" TEXT,
    "price_card_id" INTEGER,
    "price_card_name" TEXT,
    "booking_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "booking_created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "booking_updated_at" TIMESTAMP(3) NOT NULL,
    "reservation_expires_at" TIMESTAMP(3),
    "reservation_hold_count" INTEGER NOT NULL DEFAULT 0,
    "reservation_status" TEXT,
    "booking_status" TEXT,
    "is_tax_exclusive" BOOLEAN NOT NULL DEFAULT false,
    "total_quantity" INTEGER NOT NULL DEFAULT 0,
    "total_tickets" INTEGER NOT NULL DEFAULT 0,
    "meta" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "booking_record_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "booking_record_reservation_id_idx" ON "booking_record"("reservation_id");

-- CreateIndex
CREATE INDEX "booking_record_transaction_id_idx" ON "booking_record"("transaction_id");

-- CreateIndex
CREATE INDEX "booking_record_organization_id_idx" ON "booking_record"("organization_id");

-- CreateIndex
CREATE INDEX "booking_record_business_unit_id_idx" ON "booking_record"("business_unit_id");

-- CreateIndex
CREATE INDEX "booking_record_location_id_idx" ON "booking_record"("location_id");

-- CreateIndex
CREATE INDEX "booking_record_sub_location_id_idx" ON "booking_record"("sub_location_id");

-- CreateIndex
CREATE INDEX "booking_record_customer_id_idx" ON "booking_record"("customer_id");

-- CreateIndex
CREATE INDEX "booking_record_user_id_idx" ON "booking_record"("user_id");

-- CreateIndex
CREATE INDEX "booking_record_terminal_id_idx" ON "booking_record"("terminal_id");

-- CreateIndex
CREATE INDEX "booking_record_booking_date_idx" ON "booking_record"("booking_date");

-- CreateIndex
CREATE INDEX "booking_record_payment_date_idx" ON "booking_record"("payment_date");

-- CreateIndex
CREATE INDEX "booking_record_booking_status_idx" ON "booking_record"("booking_status");

-- CreateIndex
CREATE INDEX "booking_record_payment_status_idx" ON "booking_record"("payment_status");

-- CreateIndex
CREATE INDEX "booking_record_sale_channel_id_idx" ON "booking_record"("sale_channel_id");

-- CreateIndex
CREATE INDEX "booking_record_voucher_code_idx" ON "booking_record"("voucher_code");

-- CreateIndex
CREATE INDEX "booking_record_booking_created_at_idx" ON "booking_record"("booking_created_at");
