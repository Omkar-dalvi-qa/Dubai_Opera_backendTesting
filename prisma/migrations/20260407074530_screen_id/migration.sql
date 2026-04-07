-- AlterTable
ALTER TABLE "event_config" ADD COLUMN     "screen_id" INTEGER;

-- AddForeignKey
ALTER TABLE "event_config" ADD CONSTRAINT "event_config_screen_id_fkey" FOREIGN KEY ("screen_id") REFERENCES "screen"("id") ON DELETE SET NULL ON UPDATE CASCADE;
