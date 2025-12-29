/*
  Warnings:

  - You are about to drop the column `type` on the `addon` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "addon" DROP COLUMN "type",
ADD COLUMN     "days_of_week" TEXT[],
ADD COLUMN     "valid_from" TIMESTAMP(3),
ADD COLUMN     "valid_to" TIMESTAMP(3);

-- DropEnum
DROP TYPE "addon_type";

-- CreateTable
CREATE TABLE "addon_availability" (
    "id" SERIAL NOT NULL,
    "addon_id" INTEGER NOT NULL,
    "start_time" TIMESTAMP(3) NOT NULL,
    "end_time" TIMESTAMP(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "addon_availability_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "addon_availability" ADD CONSTRAINT "addon_availability_addon_id_fkey" FOREIGN KEY ("addon_id") REFERENCES "addon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
