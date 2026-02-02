/*
  Warnings:

  - You are about to drop the `course_reservation` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `course_schedule_transaction_mapper` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `course_transaction` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "course_enrollment_status" AS ENUM ('PENDING', 'ENROLLED', 'CANCELLED');

-- DropForeignKey
ALTER TABLE "course_reservation" DROP CONSTRAINT "course_reservation_course_id_fkey";

-- DropForeignKey
ALTER TABLE "course_reservation" DROP CONSTRAINT "course_reservation_customer_id_fkey";

-- DropForeignKey
ALTER TABLE "course_reservation" DROP CONSTRAINT "course_reservation_time_slot_id_fkey";

-- DropForeignKey
ALTER TABLE "course_schedule_transaction_mapper" DROP CONSTRAINT "course_schedule_transaction_mapper_course_schedule_id_fkey";

-- DropForeignKey
ALTER TABLE "course_schedule_transaction_mapper" DROP CONSTRAINT "course_schedule_transaction_mapper_course_transaction_id_fkey";

-- DropForeignKey
ALTER TABLE "course_transaction" DROP CONSTRAINT "course_transaction_course_reservation_id_fkey";

-- DropForeignKey
ALTER TABLE "course_transaction" DROP CONSTRAINT "course_transaction_currency_id_fkey";

-- DropForeignKey
ALTER TABLE "course_transaction" DROP CONSTRAINT "course_transaction_customer_id_fkey";

-- DropForeignKey
ALTER TABLE "course_transaction" DROP CONSTRAINT "course_transaction_payment_mode_id_fkey";

-- DropForeignKey
ALTER TABLE "course_transaction" DROP CONSTRAINT "course_transaction_terminal_id_fkey";

-- DropForeignKey
ALTER TABLE "course_transaction" DROP CONSTRAINT "course_transaction_user_id_fkey";

-- DropTable
DROP TABLE "course_reservation";

-- DropTable
DROP TABLE "course_schedule_transaction_mapper";

-- DropTable
DROP TABLE "course_transaction";

-- CreateTable
CREATE TABLE "course_schedule_customer_mapper" (
    "id" SERIAL NOT NULL,
    "course_schedule_id" INTEGER NOT NULL,
    "customer_id" INTEGER,
    "transaction_id" INTEGER,
    "enrollment_id" INTEGER,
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

    CONSTRAINT "course_schedule_customer_mapper_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_enrollment" (
    "id" SERIAL NOT NULL,
    "customer_id" INTEGER NOT NULL,
    "transaction_id" INTEGER NOT NULL,
    "enrollment_status" "course_enrollment_status" NOT NULL DEFAULT 'PENDING',
    "meta" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_enrollment_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "course_schedule_customer_mapper" ADD CONSTRAINT "course_schedule_customer_mapper_course_schedule_id_fkey" FOREIGN KEY ("course_schedule_id") REFERENCES "course_schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule_customer_mapper" ADD CONSTRAINT "course_schedule_customer_mapper_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule_customer_mapper" ADD CONSTRAINT "course_schedule_customer_mapper_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule_customer_mapper" ADD CONSTRAINT "course_schedule_customer_mapper_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "course_enrollment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_enrollment" ADD CONSTRAINT "course_enrollment_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_enrollment" ADD CONSTRAINT "course_enrollment_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transaction_master"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
