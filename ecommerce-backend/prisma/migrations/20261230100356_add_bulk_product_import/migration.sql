-- CreateTable
CREATE TABLE `bulk_import_jobs` (
    `id` VARCHAR(30) NOT NULL,
    `admin_id` VARCHAR(30) NOT NULL,
    `file_name` VARCHAR(255) NOT NULL,
    `stored_file_path` VARCHAR(500) NULL,
    `file_type` ENUM('XLSX', 'XLS', 'XML', 'PDF') NOT NULL,
    `file_size_bytes` INTEGER UNSIGNED NOT NULL,
    `selected_sheet` VARCHAR(150) NULL,
    `available_sheets` JSON NULL,
    `available_columns` JSON NULL,
    `column_mapping` JSON NULL,
    `status` ENUM('UPLOADED', 'PARSED', 'VALIDATED', 'QUEUED', 'PROCESSING', 'COMPLETED', 'PARTIALLY_COMPLETED', 'FAILED') NOT NULL DEFAULT 'UPLOADED',
    `duplicate_policy` ENUM('SKIP', 'UPDATE', 'REJECT') NOT NULL DEFAULT 'SKIP',
    `update_inventory_on_duplicate` BOOLEAN NOT NULL DEFAULT false,
    `idempotency_key` VARCHAR(100) NULL,
    `total_rows` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `valid_rows` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `invalid_rows` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `duplicate_rows` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `successful_rows` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `failed_rows` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `skipped_rows` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `extraction_confidence` ENUM('HIGH', 'MEDIUM', 'LOW') NULL,
    `requires_manual_review` BOOLEAN NOT NULL DEFAULT false,
    `error_report_ref` VARCHAR(500) NULL,
    `error_message` VARCHAR(1000) NULL,
    `expires_at` DATETIME(3) NULL,
    `started_at` DATETIME(3) NULL,
    `completed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `bulk_import_jobs_idempotency_key_key`(`idempotency_key`),
    INDEX `bulk_import_jobs_admin_id_created_at_idx`(`admin_id`, `created_at`),
    INDEX `bulk_import_jobs_status_created_at_idx`(`status`, `created_at`),
    INDEX `bulk_import_jobs_file_type_idx`(`file_type`),
    INDEX `bulk_import_jobs_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bulk_import_rows` (
    `id` VARCHAR(30) NOT NULL,
    `job_id` VARCHAR(30) NOT NULL,
    `row_number` INTEGER UNSIGNED NOT NULL,
    `raw_data` JSON NOT NULL,
    `mapped_data` JSON NULL,
    `sku` VARCHAR(100) NULL,
    `status` ENUM('PENDING', 'VALID', 'INVALID', 'DUPLICATE', 'IMPORTED', 'UPDATED', 'SKIPPED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `needs_review` BOOLEAN NOT NULL DEFAULT false,
    `review_approved` BOOLEAN NOT NULL DEFAULT false,
    `validation_errors` JSON NULL,
    `warnings` JSON NULL,
    `product_id` VARCHAR(30) NULL,
    `error_message` VARCHAR(1000) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `bulk_import_rows_job_id_status_idx`(`job_id`, `status`),
    INDEX `bulk_import_rows_job_id_sku_idx`(`job_id`, `sku`),
    UNIQUE INDEX `bulk_import_rows_job_id_row_number_key`(`job_id`, `row_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bulk_import_audit_logs` (
    `id` VARCHAR(30) NOT NULL,
    `entity_type` VARCHAR(50) NOT NULL,
    `entity_id` VARCHAR(30) NOT NULL,
    `action` VARCHAR(100) NOT NULL,
    `actor_id` VARCHAR(30) NULL,
    `old_value` JSON NULL,
    `new_value` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `bulk_import_audit_logs_entity_type_entity_id_created_at_idx`(`entity_type`, `entity_id`, `created_at`),
    INDEX `bulk_import_audit_logs_actor_id_created_at_idx`(`actor_id`, `created_at`),
    INDEX `bulk_import_audit_logs_action_idx`(`action`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `bulk_import_jobs` ADD CONSTRAINT `bulk_import_jobs_admin_id_fkey` FOREIGN KEY (`admin_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bulk_import_rows` ADD CONSTRAINT `bulk_import_rows_job_id_fkey` FOREIGN KEY (`job_id`) REFERENCES `bulk_import_jobs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
