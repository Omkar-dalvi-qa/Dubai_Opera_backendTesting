-- CreateTable
CREATE TABLE "det_logs" (
    "id" SERIAL NOT NULL,
    "transaction_id" INTEGER,
    "det_performance_code" TEXT,
    "create_token" BOOLEAN NOT NULL DEFAULT false,
    "create_customer" BOOLEAN NOT NULL DEFAULT false,
    "create_cart" BOOLEAN NOT NULL DEFAULT false,
    "cart_id" TEXT,
    "purchase_cart" BOOLEAN NOT NULL DEFAULT false,
    "order_id" TEXT,
    "error_message" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "det_logs_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "det_logs" ADD CONSTRAINT "det_logs_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;
