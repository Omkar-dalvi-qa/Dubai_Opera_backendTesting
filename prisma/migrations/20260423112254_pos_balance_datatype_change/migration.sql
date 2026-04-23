/*
  Warnings:

  - You are about to alter the column `value` on the `country_denomination` table. The data in that column could be lost. The data in that column will be cast from `Integer` to `Decimal(10,2)`.
  - You are about to alter the column `denomination_value` on the `pos_session_balance` table. The data in that column could be lost. The data in that column will be cast from `Integer` to `Decimal(10,2)`.

*/
-- AlterTable
ALTER TABLE "country_denomination" ALTER COLUMN "value" SET DATA TYPE DECIMAL(10,2);

-- AlterTable
ALTER TABLE "pos_session_balance" ALTER COLUMN "denomination_value" SET DATA TYPE DECIMAL(10,2);
