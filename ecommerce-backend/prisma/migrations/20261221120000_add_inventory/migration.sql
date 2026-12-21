-- CreateTable
CREATE TABLE `inventory` (
    `id` VARCHAR(30) NOT NULL,
    `product_id` VARCHAR(30) NOT NULL,
    `total_stock` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `reserved_stock` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `available_stock` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `low_stock_threshold` INTEGER UNSIGNED NOT NULL DEFAULT 10,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `inventory_product_id_key`(`product_id`),
    INDEX `inventory_available_stock_idx`(`available_stock`),
    INDEX `inventory_low_stock_threshold_idx`(`low_stock_threshold`),
    INDEX `inventory_updated_at_idx`(`updated_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventory_transactions` (
    `id` VARCHAR(30) NOT NULL,
    `product_id` VARCHAR(30) NOT NULL,
    `type` ENUM('STOCK_ADDED', 'STOCK_REMOVED', 'STOCK_RESERVED', 'STOCK_RELEASED', 'STOCK_SOLD', 'STOCK_RETURNED', 'STOCK_ADJUSTED') NOT NULL,
    `quantity` INTEGER NOT NULL,
    `previous_stock` INTEGER NOT NULL,
    `new_stock` INTEGER NOT NULL,
    `reason` VARCHAR(500) NULL,
    `admin_id` VARCHAR(30) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `inventory_transactions_product_id_created_at_idx`(`product_id`, `created_at`),
    INDEX `inventory_transactions_type_idx`(`type`),
    INDEX `inventory_transactions_admin_id_idx`(`admin_id`),
    INDEX `inventory_transactions_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `inventory` ADD CONSTRAINT `inventory_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_transactions` ADD CONSTRAINT `inventory_transactions_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_transactions` ADD CONSTRAINT `inventory_transactions_admin_id_fkey` FOREIGN KEY (`admin_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
