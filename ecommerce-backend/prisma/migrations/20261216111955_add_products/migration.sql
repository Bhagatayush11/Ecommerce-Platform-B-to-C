-- CreateTable
CREATE TABLE `products` (
    `id` VARCHAR(30) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `slug` VARCHAR(200) NOT NULL,
    `sku` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `short_description` VARCHAR(500) NULL,
    `brand` VARCHAR(100) NULL,
    `price` DECIMAL(12,2) NOT NULL,
    `compare_at_price` DECIMAL(12,2) NULL,
    `category_id` INTEGER NOT NULL,
    `status` ENUM('DRAFT', 'ACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `is_featured` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `products_slug_key`(`slug`),
    UNIQUE INDEX `products_sku_key`(`sku`),
    INDEX `products_status_idx`(`status`),
    INDEX `products_category_id_idx`(`category_id`),
    INDEX `products_brand_idx`(`brand`),
    INDEX `products_is_featured_idx`(`is_featured`),
    INDEX `products_status_category_id_idx`(`status`, `category_id`),
    INDEX `products_is_featured_status_idx`(`is_featured`, `status`),
    INDEX `products_created_at_idx`(`created_at`),
    INDEX `products_updated_at_idx`(`updated_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `products` ADD CONSTRAINT `products_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
