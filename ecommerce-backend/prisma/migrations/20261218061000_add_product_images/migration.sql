-- CreateTable
CREATE TABLE `product_images` (
    `id` VARCHAR(30) NOT NULL,
    `product_id` VARCHAR(30) NOT NULL,
    `image_url` VARCHAR(1000) NOT NULL,
    `public_id` VARCHAR(255) NOT NULL,
    `alt_text` VARCHAR(255) NULL,
    `is_primary` BOOLEAN NOT NULL DEFAULT false,
    `position` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `deletion_pending` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `product_images_public_id_key`(`public_id`),
    INDEX `product_images_product_id_position_idx`(`product_id`, `position`),
    INDEX `product_images_product_id_is_primary_idx`(`product_id`, `is_primary`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `product_images` ADD CONSTRAINT `product_images_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
