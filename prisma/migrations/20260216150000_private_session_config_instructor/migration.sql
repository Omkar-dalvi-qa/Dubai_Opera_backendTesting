-- AlterTable
ALTER TABLE "private_session_config" ADD COLUMN "instructor_id" INTEGER;

-- AddForeignKey
ALTER TABLE "private_session_config" ADD CONSTRAINT "private_session_config_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
