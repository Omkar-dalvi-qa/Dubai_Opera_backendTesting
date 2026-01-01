/*
  Warnings:

  - You are about to drop the column `time_slot_id` on the `template_configurations_config` table. All the data in the column will be lost.
  - Added the required column `product_time_slot_id` to the `template_configurations_config` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "template_configurations_config" DROP CONSTRAINT "template_configurations_config_time_slot_id_fkey";

-- AlterTable
ALTER TABLE "pricing_rule_template" ADD COLUMN     "days_of_week" TEXT[];

-- AlterTable
ALTER TABLE "template_configurations_config" DROP COLUMN "time_slot_id",
ADD COLUMN     "product_time_slot_id" INTEGER NOT NULL;

-- AddForeignKey
ALTER TABLE "template_configurations_config" ADD CONSTRAINT "template_configurations_config_product_time_slot_id_fkey" FOREIGN KEY ("product_time_slot_id") REFERENCES "product_time_slot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
