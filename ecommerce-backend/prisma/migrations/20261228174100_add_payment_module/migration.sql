-- AlterTable
ALTER TABLE `orders` ADD COLUMN `paid_at` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `payments` (
    `id` VARCHAR(30) NOT NULL,
    `order_id` VARCHAR(30) NOT NULL,
    `user_id` VARCHAR(30) NOT NULL,
    `provider` ENUM('RAZORPAY', 'STRIPE', 'PAYPAL') NOT NULL,
    `provider_order_id` VARCHAR(150) NULL,
    `provider_payment_id` VARCHAR(150) NULL,
    `provider_session_id` VARCHAR(200) NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `currency` VARCHAR(10) NOT NULL,
    `status` ENUM('CREATED', 'PENDING', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED') NOT NULL DEFAULT 'CREATED',
    `captured_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `refunded_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `failure_code` VARCHAR(100) NULL,
    `failure_reason` VARCHAR(500) NULL,
    `idempotency_key` VARCHAR(100) NULL,
    `metadata` JSON NULL,
    `authorized_at` DATETIME(3) NULL,
    `captured_at` DATETIME(3) NULL,
    `failed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `payments_order_id_idx`(`order_id`),
    INDEX `payments_user_id_idx`(`user_id`),
    INDEX `payments_provider_provider_order_id_idx`(`provider`, `provider_order_id`),
    INDEX `payments_provider_provider_payment_id_idx`(`provider`, `provider_payment_id`),
    INDEX `payments_provider_provider_session_id_idx`(`provider`, `provider_session_id`),
    INDEX `payments_status_created_at_idx`(`status`, `created_at`),
    UNIQUE INDEX `payments_user_id_idempotency_key_key`(`user_id`, `idempotency_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_transactions` (
    `id` VARCHAR(30) NOT NULL,
    `payment_id` VARCHAR(30) NOT NULL,
    `type` ENUM('CREATE', 'AUTHORIZE', 'CAPTURE', 'FAIL', 'CANCEL', 'REFUND', 'VERIFY') NOT NULL,
    `provider_transaction_id` VARCHAR(150) NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `currency` VARCHAR(10) NOT NULL,
    `status` VARCHAR(50) NOT NULL,
    `failure_reason` VARCHAR(500) NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `payment_transactions_payment_id_created_at_idx`(`payment_id`, `created_at`),
    INDEX `payment_transactions_provider_transaction_id_idx`(`provider_transaction_id`),
    INDEX `payment_transactions_type_idx`(`type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refunds` (
    `id` VARCHAR(30) NOT NULL,
    `payment_id` VARCHAR(30) NOT NULL,
    `order_id` VARCHAR(30) NOT NULL,
    `provider` ENUM('RAZORPAY', 'STRIPE', 'PAYPAL') NOT NULL,
    `provider_refund_id` VARCHAR(150) NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `currency` VARCHAR(10) NOT NULL,
    `status` ENUM('PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `reason` VARCHAR(500) NULL,
    `idempotency_key` VARCHAR(100) NOT NULL,
    `initiated_by` VARCHAR(30) NULL,
    `failure_reason` VARCHAR(500) NULL,
    `metadata` JSON NULL,
    `processed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `refunds_idempotency_key_key`(`idempotency_key`),
    INDEX `refunds_payment_id_created_at_idx`(`payment_id`, `created_at`),
    INDEX `refunds_order_id_idx`(`order_id`),
    INDEX `refunds_provider_provider_refund_id_idx`(`provider`, `provider_refund_id`),
    INDEX `refunds_status_created_at_idx`(`status`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_webhook_events` (
    `id` VARCHAR(30) NOT NULL,
    `provider` ENUM('RAZORPAY', 'STRIPE', 'PAYPAL') NOT NULL,
    `provider_event_id` VARCHAR(191) NOT NULL,
    `event_type` VARCHAR(150) NOT NULL,
    `payment_id` VARCHAR(30) NULL,
    `processing_status` ENUM('RECEIVED', 'PROCESSED', 'IGNORED', 'FAILED') NOT NULL DEFAULT 'RECEIVED',
    `received_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `processed_at` DATETIME(3) NULL,
    `retry_count` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `error_message` VARCHAR(1000) NULL,
    `payload_summary` JSON NULL,

    INDEX `payment_webhook_events_processing_status_received_at_idx`(`processing_status`, `received_at`),
    INDEX `payment_webhook_events_payment_id_idx`(`payment_id`),
    UNIQUE INDEX `payment_webhook_events_provider_provider_event_id_key`(`provider`, `provider_event_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_status_history` (
    `id` VARCHAR(30) NOT NULL,
    `payment_id` VARCHAR(30) NOT NULL,
    `previous_status` ENUM('CREATED', 'PENDING', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED') NULL,
    `new_status` ENUM('CREATED', 'PENDING', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED') NOT NULL,
    `actor_type` ENUM('CUSTOMER', 'ADMIN', 'SYSTEM', 'WEBHOOK') NOT NULL DEFAULT 'SYSTEM',
    `actor_id` VARCHAR(30) NULL,
    `reason` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `payment_status_history_payment_id_created_at_idx`(`payment_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_audit_logs` (
    `id` VARCHAR(30) NOT NULL,
    `entity_type` VARCHAR(50) NOT NULL,
    `entity_id` VARCHAR(30) NOT NULL,
    `action` VARCHAR(100) NOT NULL,
    `actor_id` VARCHAR(30) NULL,
    `old_value` JSON NULL,
    `new_value` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `payment_audit_logs_entity_type_entity_id_created_at_idx`(`entity_type`, `entity_id`, `created_at`),
    INDEX `payment_audit_logs_actor_id_created_at_idx`(`actor_id`, `created_at`),
    INDEX `payment_audit_logs_action_idx`(`action`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_transactions` ADD CONSTRAINT `payment_transactions_payment_id_fkey` FOREIGN KEY (`payment_id`) REFERENCES `payments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_payment_id_fkey` FOREIGN KEY (`payment_id`) REFERENCES `payments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_webhook_events` ADD CONSTRAINT `payment_webhook_events_payment_id_fkey` FOREIGN KEY (`payment_id`) REFERENCES `payments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_status_history` ADD CONSTRAINT `payment_status_history_payment_id_fkey` FOREIGN KEY (`payment_id`) REFERENCES `payments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
