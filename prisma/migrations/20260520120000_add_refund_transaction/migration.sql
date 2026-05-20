-- CreateTable
CREATE TABLE `refund_transaction` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reservation_id` INTEGER NOT NULL,
    `transaction_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `refund_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `refund_transaction_reservation_id_idx`(`reservation_id`),
    INDEX `refund_transaction_transaction_id_idx`(`transaction_id`),
    INDEX `refund_transaction_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `refund_transaction` ADD CONSTRAINT `refund_transaction_reservation_id_fkey` FOREIGN KEY (`reservation_id`) REFERENCES `reservation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refund_transaction` ADD CONSTRAINT `refund_transaction_transaction_id_fkey` FOREIGN KEY (`transaction_id`) REFERENCES `transaction_master`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refund_transaction` ADD CONSTRAINT `refund_transaction_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
