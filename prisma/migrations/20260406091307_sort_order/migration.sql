/*
  Warnings:

  - Added the required column `sort_order` to the `event_cast_and_crew` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "event_cast_and_crew" ADD COLUMN     "sort_order" INTEGER NOT NULL;
