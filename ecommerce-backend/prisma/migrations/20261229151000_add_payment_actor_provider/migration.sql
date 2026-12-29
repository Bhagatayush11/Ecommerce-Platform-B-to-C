-- AlterTable: Add PROVIDER value to payment_status_history.actor_type enum without altering existing rows
ALTER TABLE `payment_status_history`
  MODIFY COLUMN `actor_type` ENUM('CUSTOMER', 'ADMIN', 'PROVIDER', 'SYSTEM', 'WEBHOOK') NOT NULL DEFAULT 'SYSTEM';
