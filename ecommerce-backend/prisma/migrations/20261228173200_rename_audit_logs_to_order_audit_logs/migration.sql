-- Safe in-place rename (preserves all existing rows; MySQL 8.4)
RENAME TABLE `audit_logs` TO `order_audit_logs`;

ALTER TABLE `order_audit_logs`
    RENAME INDEX `audit_logs_entity_type_entity_id_created_at_idx` TO `order_audit_logs_entity_type_entity_id_created_at_idx`,
    RENAME INDEX `audit_logs_actor_id_created_at_idx` TO `order_audit_logs_actor_id_created_at_idx`,
    RENAME INDEX `audit_logs_action_idx` TO `order_audit_logs_action_idx`;
