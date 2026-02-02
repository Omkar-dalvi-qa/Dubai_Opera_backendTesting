-- CreateEnum
CREATE TYPE "course_schedule_transaction_status" AS ENUM ('ATTENDED', 'ABSENT', 'CANCELLED', 'POSTPONED');

-- CreateTable
CREATE TABLE "course_reservation" (
    "id" SERIAL NOT NULL,
    "course_id" INTEGER NOT NULL,
    "time_slot_id" INTEGER NOT NULL,
    "customer_id" INTEGER NOT NULL,
    "flexible_start_date" TIMESTAMP(3) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "addon_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "sub_total" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "tax_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "discount_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "grand_total" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_reservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_transaction" (
    "id" SERIAL NOT NULL,
    "course_reservation_id" INTEGER NOT NULL,
    "user_id" INTEGER,
    "customer_id" INTEGER,
    "payment_mode_id" INTEGER NOT NULL,
    "terminal_id" INTEGER,
    "payment_status" "payment_status" NOT NULL DEFAULT 'INITIATED',
    "currency_id" INTEGER,
    "amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "addon_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "sub_total" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "tax_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "discount_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "grand_total" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "days_of_week" TEXT[],
    "total_days" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_schedule_transaction_mapper" (
    "id" SERIAL NOT NULL,
    "course_schedule_id" INTEGER NOT NULL,
    "course_transaction_id" INTEGER NOT NULL,
    "status" "course_schedule_transaction_status" NOT NULL,
    "postponed_date" TIMESTAMP(3),
    "postponed_reason" TEXT,
    "postponed_to_date" TIMESTAMP(3),
    "comments" TEXT,
    "rating" INTEGER,
    "feedback" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_schedule_transaction_mapper_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "course_reservation" ADD CONSTRAINT "course_reservation_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_reservation" ADD CONSTRAINT "course_reservation_time_slot_id_fkey" FOREIGN KEY ("time_slot_id") REFERENCES "time_slot_range"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_reservation" ADD CONSTRAINT "course_reservation_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_transaction" ADD CONSTRAINT "course_transaction_course_reservation_id_fkey" FOREIGN KEY ("course_reservation_id") REFERENCES "course_reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_transaction" ADD CONSTRAINT "course_transaction_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_transaction" ADD CONSTRAINT "course_transaction_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_transaction" ADD CONSTRAINT "course_transaction_payment_mode_id_fkey" FOREIGN KEY ("payment_mode_id") REFERENCES "payment_mode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_transaction" ADD CONSTRAINT "course_transaction_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_transaction" ADD CONSTRAINT "course_transaction_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "currency"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule_transaction_mapper" ADD CONSTRAINT "course_schedule_transaction_mapper_course_schedule_id_fkey" FOREIGN KEY ("course_schedule_id") REFERENCES "course_schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule_transaction_mapper" ADD CONSTRAINT "course_schedule_transaction_mapper_course_transaction_id_fkey" FOREIGN KEY ("course_transaction_id") REFERENCES "course_transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
