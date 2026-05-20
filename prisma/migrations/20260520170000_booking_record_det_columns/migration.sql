-- booking_record: align DB with Prisma schema (det_section_code, seller_code)
ALTER TABLE `booking_record` ADD COLUMN `det_section_code` VARCHAR(191) NULL;
ALTER TABLE `booking_record` ADD COLUMN `seller_code` VARCHAR(191) NULL;
