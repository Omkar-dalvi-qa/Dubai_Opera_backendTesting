-- AlterTable
ALTER TABLE "private_session_config" ADD COLUMN "attribute_id" INTEGER;

-- AddForeignKey
ALTER TABLE "private_session_config" ADD CONSTRAINT "private_session_config_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "attribute_value"("id") ON DELETE SET NULL ON UPDATE CASCADE;
