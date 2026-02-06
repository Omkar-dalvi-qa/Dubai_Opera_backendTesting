/*
  Warnings:

  - The values [UPDATE_FIRMWARE,UPDATE_DRIVER,GET_STATUS,GET_DEVICE_INFO,GET_DEVICE_LOG] on the enum `CommandType` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "CommandType_new" AS ENUM ('SHOW_LABEL', 'HIDE_LABEL', 'SHOW_DEBUG_INFO', 'HIDE_DEBUG_INFO', 'REBOOT', 'RELOAD', 'SHUTDOWN', 'SCREENSHOT', 'CLEAR_CACHE');
ALTER TABLE "terminal_commands" ALTER COLUMN "command_type" TYPE "CommandType_new" USING ("command_type"::text::"CommandType_new");
ALTER TYPE "CommandType" RENAME TO "CommandType_old";
ALTER TYPE "CommandType_new" RENAME TO "CommandType";
DROP TYPE "public"."CommandType_old";
COMMIT;

-- AlterTable
ALTER TABLE "terminal" ADD COLUMN     "device_name" TEXT,
ADD COLUMN     "device_os" TEXT,
ADD COLUMN     "device_os_version" TEXT,
ADD COLUMN     "hardware_id" TEXT;
