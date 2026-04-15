/*
  Warnings:

  - A unique constraint covering the columns `[code,is_deleted]` on the table `bank` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "bank_code_key";

-- DropIndex
DROP INDEX "bank_name_key";

-- CreateIndex
CREATE UNIQUE INDEX "bank_code_is_deleted_key" ON "bank"("code", "is_deleted");
