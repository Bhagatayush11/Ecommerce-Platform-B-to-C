-- AlterTable: users
ALTER TABLE `users`
    ADD COLUMN `email_verified` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `phone_verified` BOOLEAN NOT NULL DEFAULT false;

-- Backfill verification booleans from existing timestamps
UPDATE `users`
SET `email_verified` = (`email_verified_at` IS NOT NULL),
    `phone_verified` = (`phone_verified_at` IS NOT NULL);

-- CreateTable: verification_records
CREATE TABLE `verification_records` (
    `id` VARCHAR(30) NOT NULL,
    `user_id` VARCHAR(30) NOT NULL,
    `type` ENUM('EMAIL', 'PHONE') NOT NULL,
    `destination` VARCHAR(191) NOT NULL,
    `otp_hash` VARCHAR(255) NOT NULL,
    `status` ENUM('PENDING', 'VERIFIED', 'EXPIRED', 'FAILED', 'SUPERSEDED') NOT NULL DEFAULT 'PENDING',
    `attempts` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `max_attempts` INTEGER UNSIGNED NOT NULL DEFAULT 5,
    `expires_at` DATETIME(3) NOT NULL,
    `verified_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `verification_records_user_id_type_status_idx`(`user_id`, `type`, `status`),
    INDEX `verification_records_destination_type_status_idx`(`destination`, `type`, `status`),
    INDEX `verification_records_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: user_audit_logs
CREATE TABLE `user_audit_logs` (
    `id` VARCHAR(30) NOT NULL,
    `user_id` VARCHAR(30) NULL,
    `action` VARCHAR(100) NOT NULL,
    `channel` VARCHAR(20) NULL,
    `outcome` VARCHAR(30) NOT NULL,
    `ip_address` VARCHAR(45) NULL,
    `user_agent` VARCHAR(500) NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `user_audit_logs_user_id_created_at_idx`(`user_id`, `created_at`),
    INDEX `user_audit_logs_action_created_at_idx`(`action`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `verification_records`
    ADD CONSTRAINT `verification_records_user_id_fkey`
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_audit_logs`
    ADD CONSTRAINT `user_audit_logs_user_id_fkey`
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
