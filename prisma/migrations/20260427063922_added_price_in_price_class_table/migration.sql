/*
  Warnings:

  - Made the column `ticket_type_id` on table `price_card_ticket_types` required. This step will fail if there are existing NULL values in that column.

*/
-- DropForeignKey
ALTER TABLE "price_card_ticket_types" DROP CONSTRAINT "price_card_ticket_types_ticket_type_id_fkey";

-- AlterTable
ALTER TABLE "price_card_class" ADD COLUMN     "price" DECIMAL(10,2);

-- AlterTable
ALTER TABLE "price_card_ticket_types" ALTER COLUMN "ticket_type_id" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "price_card_ticket_types" ADD CONSTRAINT "price_card_ticket_types_ticket_type_id_fkey" FOREIGN KEY ("ticket_type_id") REFERENCES "ticket_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
