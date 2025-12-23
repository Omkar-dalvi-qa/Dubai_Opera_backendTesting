/*
  Warnings:

  - You are about to drop the column `response_code` on the `terminal_commands` table. All the data in the column will be lost.
  - You are about to drop the column `response_message` on the `terminal_commands` table. All the data in the column will be lost.
  - You are about to drop the column `response_payload` on the `terminal_commands` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "terminal_status" AS ENUM ('PENDING', 'REJECTED', 'APPROVED');

-- DropForeignKey
ALTER TABLE "terminal" DROP CONSTRAINT "terminal_business_unit_id_fkey";

-- AlterTable
ALTER TABLE "terminal" ADD COLUMN     "status" "terminal_status" NOT NULL DEFAULT 'PENDING',
ALTER COLUMN "business_unit_id" DROP NOT NULL;

-- AlterTable
ALTER TABLE "terminal_commands" DROP COLUMN "response_code",
DROP COLUMN "response_message",
DROP COLUMN "response_payload";

-- AddForeignKey
ALTER TABLE "terminal" ADD CONSTRAINT "terminal_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terminal" ADD CONSTRAINT "terminal_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
