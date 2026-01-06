/*
  Warnings:

  - You are about to drop the column `sale_channel_id` on the `pricing_rule_template` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "pricing_rule_template" DROP CONSTRAINT "pricing_rule_template_sale_channel_id_fkey";

-- AlterTable
ALTER TABLE "pricing_rule_template" DROP COLUMN "sale_channel_id";

-- CreateTable
CREATE TABLE "pricing_rule_template_sale_channel" (
    "id" SERIAL NOT NULL,
    "pricing_rule_template_id" INTEGER NOT NULL,
    "sale_channel_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pricing_rule_template_sale_channel_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "pricing_rule_template_sale_channel" ADD CONSTRAINT "pricing_rule_template_sale_channel_pricing_rule_template_i_fkey" FOREIGN KEY ("pricing_rule_template_id") REFERENCES "pricing_rule_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_rule_template_sale_channel" ADD CONSTRAINT "pricing_rule_template_sale_channel_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
