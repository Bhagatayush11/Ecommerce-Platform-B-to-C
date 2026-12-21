export const ADMIN_PERMISSIONS = {
  PRODUCTS_READ: "products:read",
  PRODUCTS_CREATE: "products:create",
  PRODUCTS_UPDATE: "products:update",
  PRODUCTS_DELETE: "products:delete",
  CATEGORIES_MANAGE: "categories:manage",
  ORDERS_READ: "orders:read",
  ORDERS_UPDATE: "orders:update",
  INVENTORY_READ: "inventory:read",
  INVENTORY_UPDATE: "inventory:update",
  INVENTORY_ADJUST: "inventory:adjust",
  INVENTORY_HISTORY_READ: "inventory:history:read",
} as const;
