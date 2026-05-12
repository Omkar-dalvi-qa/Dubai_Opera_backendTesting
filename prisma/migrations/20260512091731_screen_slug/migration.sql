/*
  Warnings:

  - Added the required column `slug` to the `screen` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "screen" ADD COLUMN     "slug" TEXT NOT NULL;
