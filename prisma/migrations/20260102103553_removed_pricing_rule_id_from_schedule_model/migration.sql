/*
  Warnings:

  - You are about to drop the column `pricing_rule_id` on the `schedule` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "schedule" DROP CONSTRAINT "schedule_pricing_rule_id_fkey";

-- AlterTable
ALTER TABLE "schedule" DROP COLUMN "pricing_rule_id";
