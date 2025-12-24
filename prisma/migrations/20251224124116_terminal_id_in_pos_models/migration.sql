-- AlterTable
ALTER TABLE "pos_session" ADD COLUMN     "terminal_id" INTEGER;

-- AlterTable
ALTER TABLE "token" ADD COLUMN     "terminal_id" INTEGER;

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session" ADD CONSTRAINT "pos_session_terminal_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "terminal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
