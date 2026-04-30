-- CreateTable
CREATE TABLE "cash_card_config" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "cash_card_id" INTEGER,
    "validity_days" INTEGER,
    "terms_and_conditions" TEXT,
    "max_cards_per_transaction" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_card_config_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cash_card_config_product_id_key" ON "cash_card_config"("product_id");

-- CreateIndex
CREATE INDEX "cash_card_config_cash_card_id_idx" ON "cash_card_config"("cash_card_id");

-- AddForeignKey
ALTER TABLE "cash_card_config" ADD CONSTRAINT "cash_card_config_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_card_config" ADD CONSTRAINT "cash_card_config_cash_card_id_fkey" FOREIGN KEY ("cash_card_id") REFERENCES "cash_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;
