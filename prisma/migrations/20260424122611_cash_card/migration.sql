-- CreateEnum
CREATE TYPE "CashCardTransactionType" AS ENUM ('ISSUE', 'RECHARGE', 'SWIPE', 'REFUND', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "CashCardTransactionStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PlaySessionStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'EXPIRED', 'CANCELLED');

-- CreateTable
CREATE TABLE "cash_card" (
    "id" SERIAL NOT NULL,
    "card_number" VARCHAR(64) NOT NULL,
    "card_type" VARCHAR(64) NOT NULL DEFAULT 'standard',
    "business_unit_id" INTEGER,
    "location_id" INTEGER,
    "sub_location_id" INTEGER,
    "holder_name" VARCHAR(255),
    "holder_email" VARCHAR(255),
    "holder_phone" VARCHAR(64),
    "holder_age" INTEGER,
    "balance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total_recharged" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total_spent" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" VARCHAR(64) NOT NULL DEFAULT 'active',
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issued_by" INTEGER,
    "expires_at" TIMESTAMP(3),
    "last_used_at" TIMESTAMP(3),
    "last_recharged_at" TIMESTAMP(3),
    "card_serial" VARCHAR(128),
    "rfid_tag" VARCHAR(128),
    "barcode" VARCHAR(128),
    "auto_recharge" BOOLEAN NOT NULL DEFAULT false,
    "auto_recharge_amount" DECIMAL(12,2),
    "auto_recharge_threshold" DECIMAL(12,2),
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_card_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_card_transaction" (
    "id" SERIAL NOT NULL,
    "cash_card_id" INTEGER NOT NULL,
    "transaction_type" "CashCardTransactionType" NOT NULL,
    "status" "CashCardTransactionStatus" NOT NULL DEFAULT 'PENDING',
    "amount" DECIMAL(12,2) NOT NULL,
    "balance_before" DECIMAL(12,2) NOT NULL,
    "balance_after" DECIMAL(12,2) NOT NULL,
    "transaction_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "payment_method" VARCHAR(128),
    "payment_reference" VARCHAR(255),
    "payment_mode_id" INTEGER,
    "customer_name" VARCHAR(255),
    "customer_email" VARCHAR(255),
    "customer_phone" VARCHAR(64),
    "vending_machine_id" INTEGER,
    "play_session_id" INTEGER,
    "description" TEXT,
    "notes" TEXT,
    "processed_by" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_card_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cash_card_business_unit_id_idx" ON "cash_card"("business_unit_id");

-- CreateIndex
CREATE INDEX "cash_card_location_id_idx" ON "cash_card"("location_id");

-- CreateIndex
CREATE INDEX "cash_card_sub_location_id_idx" ON "cash_card"("sub_location_id");

-- CreateIndex
CREATE INDEX "cash_card_issued_by_idx" ON "cash_card"("issued_by");

-- CreateIndex
CREATE INDEX "cash_card_status_idx" ON "cash_card"("status");

-- CreateIndex
CREATE UNIQUE INDEX "cash_card_card_number_key" ON "cash_card"("card_number");

-- CreateIndex
CREATE INDEX "cash_card_transaction_cash_card_id_idx" ON "cash_card_transaction"("cash_card_id");

-- CreateIndex
CREATE INDEX "cash_card_transaction_transaction_type_idx" ON "cash_card_transaction"("transaction_type");

-- CreateIndex
CREATE INDEX "cash_card_transaction_status_idx" ON "cash_card_transaction"("status");

-- CreateIndex
CREATE INDEX "cash_card_transaction_transaction_date_idx" ON "cash_card_transaction"("transaction_date");

-- CreateIndex
CREATE INDEX "cash_card_transaction_payment_mode_id_idx" ON "cash_card_transaction"("payment_mode_id");

-- CreateIndex
CREATE INDEX "cash_card_transaction_vending_machine_id_idx" ON "cash_card_transaction"("vending_machine_id");

-- CreateIndex
CREATE INDEX "cash_card_transaction_play_session_id_idx" ON "cash_card_transaction"("play_session_id");

-- CreateIndex
CREATE INDEX "cash_card_transaction_processed_by_idx" ON "cash_card_transaction"("processed_by");

-- AddForeignKey
ALTER TABLE "cash_card_transaction" ADD CONSTRAINT "cash_card_transaction_cash_card_id_fkey" FOREIGN KEY ("cash_card_id") REFERENCES "cash_card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
