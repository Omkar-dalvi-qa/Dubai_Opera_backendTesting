/*
  Warnings:

  - You are about to drop the column `checksum_sha256` on the `app_version` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "app_version" DROP COLUMN "checksum_sha256";
