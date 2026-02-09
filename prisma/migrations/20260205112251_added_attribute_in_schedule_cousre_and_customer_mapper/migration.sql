-- AlterTable
ALTER TABLE "course_schedule" ADD COLUMN     "attribute_id" INTEGER;

-- AlterTable
ALTER TABLE "course_schedule_customer_mapper" ADD COLUMN     "attribute_id" INTEGER;

-- AddForeignKey
ALTER TABLE "course_schedule" ADD CONSTRAINT "course_schedule_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "attribute_value"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_schedule_customer_mapper" ADD CONSTRAINT "course_schedule_customer_mapper_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "attribute_value"("id") ON DELETE SET NULL ON UPDATE CASCADE;
