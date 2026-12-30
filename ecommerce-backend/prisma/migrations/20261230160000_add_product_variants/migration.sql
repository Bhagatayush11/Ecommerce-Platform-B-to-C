-- AlterTable: products
ALTER TABLE `products`
    ADD COLUMN `has_variants` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable: product_attributes
CREATE TABLE `product_attributes` (
    `id` VARCHAR(30) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(120) NOT NULL,
    `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `product_attributes_slug_key`(`slug`),
    INDEX `product_attributes_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: product_attribute_values
CREATE TABLE `product_attribute_values` (
    `id` VARCHAR(30) NOT NULL,
    `attribute_id` VARCHAR(30) NOT NULL,
    `value` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(120) NOT NULL,
    `color_hex` VARCHAR(20) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `product_attribute_values_attribute_id_slug_key`(`attribute_id`, `slug`),
    INDEX `product_attribute_values_attribute_id_idx`(`attribute_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: product_variants
CREATE TABLE `product_variants` (
    `id` VARCHAR(30) NOT NULL,
    `product_id` VARCHAR(30) NOT NULL,
    `sku` VARCHAR(100) NOT NULL,
    `price` DECIMAL(12, 2) NOT NULL,
    `compare_at_price` DECIMAL(12, 2) NULL,
    `combination_key` VARCHAR(255) NOT NULL,
    `status` ENUM('ACTIVE', 'INACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
    `is_default` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `product_variants_sku_key`(`sku`),
    UNIQUE INDEX `product_variants_product_id_combination_key_key`(`product_id`, `combination_key`),
    INDEX `product_variants_product_id_status_idx`(`product_id`, `status`),
    INDEX `product_variants_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: product_variant_attributes
CREATE TABLE `product_variant_attributes` (
    `id` VARCHAR(30) NOT NULL,
    `variant_id` VARCHAR(30) NOT NULL,
    `attribute_id` VARCHAR(30) NOT NULL,
    `attribute_value_id` VARCHAR(30) NOT NULL,

    UNIQUE INDEX `product_variant_attributes_variant_id_attribute_id_key`(`variant_id`, `attribute_id`),
    INDEX `product_variant_attributes_attribute_id_idx`(`attribute_id`),
    INDEX `product_variant_attributes_attribute_value_id_idx`(`attribute_value_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable: product_images
ALTER TABLE `product_images`
    ADD COLUMN `variant_id` VARCHAR(30) NULL;

CREATE INDEX `product_images_variant_id_position_idx` ON `product_images`(`variant_id`, `position`);

-- AlterTable: inventory (preserve FK index before dropping unique constraint on product_id)
ALTER TABLE `inventory`
    ADD COLUMN `variant_id` VARCHAR(30) NULL;

CREATE INDEX `inventory_product_id_idx` ON `inventory`(`product_id`);
CREATE UNIQUE INDEX `inventory_variant_id_key` ON `inventory`(`variant_id`);
DROP INDEX `inventory_product_id_key` ON `inventory`;

-- AlterTable: inventory_transactions
ALTER TABLE `inventory_transactions`
    ADD COLUMN `variant_id` VARCHAR(30) NULL;

CREATE INDEX `inventory_transactions_variant_id_created_at_idx` ON `inventory_transactions`(`variant_id`, `created_at`);

-- AlterTable: cart_items (create new unique index before dropping legacy index to keep FK index)
ALTER TABLE `cart_items`
    ADD COLUMN `variant_id` VARCHAR(30) NULL,
    ADD COLUMN `variant_key` VARCHAR(30) NOT NULL DEFAULT '';

CREATE UNIQUE INDEX `cart_items_cart_id_product_id_variant_key_key` ON `cart_items`(`cart_id`, `product_id`, `variant_key`);
CREATE INDEX `cart_items_variant_id_idx` ON `cart_items`(`variant_id`);
DROP INDEX `cart_items_cart_id_product_id_key` ON `cart_items`;

-- AlterTable: order_items (immutable snapshot fields; no cascade delete)
ALTER TABLE `order_items`
    ADD COLUMN `variant_id` VARCHAR(30) NULL,
    ADD COLUMN `variant_attributes` JSON NULL;

CREATE INDEX `order_items_variant_id_idx` ON `order_items`(`variant_id`);

-- AddForeignKey
ALTER TABLE `product_attribute_values`
    ADD CONSTRAINT `product_attribute_values_attribute_id_fkey`
    FOREIGN KEY (`attribute_id`) REFERENCES `product_attributes`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `product_variants`
    ADD CONSTRAINT `product_variants_product_id_fkey`
    FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `product_variant_attributes`
    ADD CONSTRAINT `product_variant_attributes_variant_id_fkey`
    FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `product_variant_attributes`
    ADD CONSTRAINT `product_variant_attributes_attribute_id_fkey`
    FOREIGN KEY (`attribute_id`) REFERENCES `product_attributes`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `product_variant_attributes`
    ADD CONSTRAINT `product_variant_attributes_attribute_value_id_fkey`
    FOREIGN KEY (`attribute_value_id`) REFERENCES `product_attribute_values`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `product_images`
    ADD CONSTRAINT `product_images_variant_id_fkey`
    FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `inventory`
    ADD CONSTRAINT `inventory_variant_id_fkey`
    FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `inventory_transactions`
    ADD CONSTRAINT `inventory_transactions_variant_id_fkey`
    FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `cart_items`
    ADD CONSTRAINT `cart_items_variant_id_fkey`
    FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
