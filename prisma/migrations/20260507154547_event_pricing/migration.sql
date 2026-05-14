-- CreateTable
CREATE TABLE "event_pricing_schedule" (
    "id" SERIAL NOT NULL,
    "event_pricing_id" INTEGER NOT NULL,
    "schedule_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "event_pricing_schedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_pricing_sale_channel" (
    "id" SERIAL NOT NULL,
    "event_pricing_id" INTEGER NOT NULL,
    "sale_channel_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "event_pricing_sale_channel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_pricing_vouchers" (
    "id" SERIAL NOT NULL,
    "event_pricing_id" INTEGER NOT NULL,
    "voucher_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "event_pricing_vouchers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "event_pricing_schedule_event_pricing_id_idx" ON "event_pricing_schedule"("event_pricing_id");

-- CreateIndex
CREATE INDEX "event_pricing_schedule_schedule_id_idx" ON "event_pricing_schedule"("schedule_id");

-- CreateIndex
CREATE INDEX "event_pricing_sale_channel_event_pricing_id_idx" ON "event_pricing_sale_channel"("event_pricing_id");

-- CreateIndex
CREATE INDEX "event_pricing_sale_channel_sale_channel_id_idx" ON "event_pricing_sale_channel"("sale_channel_id");

-- CreateIndex
CREATE INDEX "event_pricing_vouchers_event_pricing_id_idx" ON "event_pricing_vouchers"("event_pricing_id");

-- CreateIndex
CREATE INDEX "event_pricing_vouchers_voucher_id_idx" ON "event_pricing_vouchers"("voucher_id");

-- AddForeignKey
ALTER TABLE "event_pricing_schedule" ADD CONSTRAINT "event_pricing_schedule_event_pricing_id_fkey" FOREIGN KEY ("event_pricing_id") REFERENCES "event_pricing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_pricing_schedule" ADD CONSTRAINT "event_pricing_schedule_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_pricing_sale_channel" ADD CONSTRAINT "event_pricing_sale_channel_event_pricing_id_fkey" FOREIGN KEY ("event_pricing_id") REFERENCES "event_pricing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_pricing_sale_channel" ADD CONSTRAINT "event_pricing_sale_channel_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_pricing_vouchers" ADD CONSTRAINT "event_pricing_vouchers_event_pricing_id_fkey" FOREIGN KEY ("event_pricing_id") REFERENCES "event_pricing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_pricing_vouchers" ADD CONSTRAINT "event_pricing_vouchers_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
