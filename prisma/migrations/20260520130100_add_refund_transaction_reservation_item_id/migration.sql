-- AlterTable
ALTER TABLE `refund_transaction` ADD COLUMN `reservation_item_id` INTEGER NOT NULL;

-- CreateIndex
CREATE INDEX `refund_transaction_reservation_item_id_idx` ON `refund_transaction`(`reservation_item_id`);

-- AddForeignKey
ALTER TABLE `refund_transaction` ADD CONSTRAINT `refund_transaction_reservation_item_id_fkey` FOREIGN KEY (`reservation_item_id`) REFERENCES `reservation_item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
