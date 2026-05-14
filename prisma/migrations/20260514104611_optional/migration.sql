-- DropForeignKey
ALTER TABLE "seats" DROP CONSTRAINT "seats_ticket_class_id_fkey";

-- AlterTable
ALTER TABLE "seats" ALTER COLUMN "row" DROP NOT NULL,
ALTER COLUMN "name" DROP NOT NULL,
ALTER COLUMN "col" DROP NOT NULL,
ALTER COLUMN "ticket_class_id" DROP NOT NULL,
ALTER COLUMN "status" DROP NOT NULL,
ALTER COLUMN "group_id" DROP NOT NULL,
ALTER COLUMN "reserve_type_id" DROP NOT NULL,
ALTER COLUMN "Xposition" DROP NOT NULL,
ALTER COLUMN "Yposition" DROP NOT NULL,
ALTER COLUMN "rotation" DROP NOT NULL,
ALTER COLUMN "is_table_seat" DROP NOT NULL,
ALTER COLUMN "is_round" DROP NOT NULL,
ALTER COLUMN "sst_seat_type" DROP NOT NULL,
ALTER COLUMN "zone_id" DROP NOT NULL,
ALTER COLUMN "is_wheelchair" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "seats" ADD CONSTRAINT "seats_ticket_class_id_fkey" FOREIGN KEY ("ticket_class_id") REFERENCES "ticket_class"("id") ON DELETE SET NULL ON UPDATE CASCADE;
