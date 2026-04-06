/*
  Warnings:

  - You are about to drop the column `stage_name` on the `cast_and_crew` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "cast_and_crew" DROP COLUMN "stage_name";

-- AlterTable
ALTER TABLE "event_cast_and_crew" ADD COLUMN     "stage_name" TEXT;
