/*
  Warnings:

  - A unique constraint covering the columns `[organization_id,name,is_deleted]` on the table `genders` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `organization_id` to the `genders` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "genders_name_is_deleted_key";

-- AlterTable
ALTER TABLE "genders" ADD COLUMN     "organization_id" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "is_super_admin" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "genders_organization_id_name_is_deleted_key" ON "genders"("organization_id", "name", "is_deleted");

-- AddForeignKey
ALTER TABLE "genders" ADD CONSTRAINT "genders_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
