/*
  Warnings:

  - Added the required column `slug` to the `event_season` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "event_season" ADD COLUMN     "slug" VARCHAR(128) NOT NULL;
