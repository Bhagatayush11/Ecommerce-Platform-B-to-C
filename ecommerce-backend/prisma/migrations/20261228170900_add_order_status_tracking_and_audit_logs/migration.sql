-- CreateTable: order_statuses lookup table
CREATE TABLE `order_statuses` (
    `code` VARCHAR(30) NOT NULL,
    `label` VARCHAR(100) NOT NULL,
    `is_terminal` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Seed all existing OrderStatus enum values BEFORE introducing foreign keys
INSERT INTO `order_statuses` (`code`, `label`, `is_terminal`) VALUES
    ('PENDING', 'Pending', false),
    ('CONFIRMED', 'Confirmed', false),
    ('PROCESSING', 'Processing', false),
    ('SHIPPED', 'Shipped', false),
    ('OUT_FOR_DELIVERY', 'Out for Delivery', false),
    ('DELIVERED', 'Delivered', true),
    ('CANCELLED', 'Cancelled', true),
    ('FAILED', 'Failed', true);

-- AlterTable: migrate orders.status from ENUM to VARCHAR(30) in-place (preserves all rows and values)
ALTER TABLE `orders`
    MODIFY `status` VARCHAR(30) NOT NULL DEFAULT 'PENDING';

-- AlterTable: migrate order_status_history status columns and add actor_type (preserves all rows and composite index)
ALTER TABLE `order_status_history`
    ADD COLUMN `actor_type` ENUM('CUSTOMER', 'ADMIN', 'SYSTEM', 'WEBHOOK') NOT NULL DEFAULT 'SYSTEM',
    MODIFY `previous_status` VARCHAR(30) NULL,
    MODIFY `new_status` VARCHAR(30) NOT NULL;

-- Backfill actor_type for existing history records based on changed_by user role
UPDATE `order_status_history` h
LEFT JOIN `user_roles` ur ON ur.`user_id` = h.`changed_by`
LEFT JOIN `roles` r ON r.`id` = ur.`role_id` AND r.`name` = 'ADMIN'
SET h.`actor_type` = CASE
    WHEN h.`changed_by` IS NULL THEN 'SYSTEM'
    WHEN r.`id` IS NOT NULL THEN 'ADMIN'
    ELSE 'CUSTOMER'
END;

-- CreateTable: append-only audit_logs table
CREATE TABLE `audit_logs` (
    `id` VARCHAR(30) NOT NULL,
    `entity_type` VARCHAR(50) NOT NULL,
    `entity_id` VARCHAR(30) NOT NULL,
    `action` VARCHAR(100) NOT NULL,
    `actor_id` VARCHAR(30) NULL,
    `old_value` JSON NULL,
    `new_value` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_entity_type_entity_id_created_at_idx`(`entity_type`, `entity_id`, `created_at`),
    INDEX `audit_logs_actor_id_created_at_idx`(`actor_id`, `created_at`),
    INDEX `audit_logs_action_idx`(`action`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex (note: order_status_history_order_id_created_at_idx already exists)
CREATE INDEX `order_status_history_previous_status_idx` ON `order_status_history`(`previous_status`);
CREATE INDEX `order_status_history_new_status_idx` ON `order_status_history`(`new_status`);

-- AddForeignKey
ALTER TABLE `orders`
    ADD CONSTRAINT `orders_status_fkey`
    FOREIGN KEY (`status`) REFERENCES `order_statuses`(`code`)
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `order_status_history`
    ADD CONSTRAINT `order_status_history_previous_status_fkey`
    FOREIGN KEY (`previous_status`) REFERENCES `order_statuses`(`code`)
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `order_status_history`
    ADD CONSTRAINT `order_status_history_new_status_fkey`
    FOREIGN KEY (`new_status`) REFERENCES `order_statuses`(`code`)
    ON DELETE RESTRICT ON UPDATE CASCADE;
