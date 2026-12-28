export const PERMISSIONS = {
  USERS_READ: "users:read",
  USERS_CREATE: "users:create",
  USERS_UPDATE: "users:update",
  USERS_DELETE: "users:delete",

  PRODUCTS_READ: "products:read",
  PRODUCTS_CREATE: "products:create",
  PRODUCTS_UPDATE: "products:update",
  PRODUCTS_DELETE: "products:delete",

  ORDERS_READ: "orders:read",
  ORDERS_UPDATE: "orders:update",

  PAYMENTS_READ: "payments:read",
  PAYMENTS_REFUND: "payments:refund",

  INVENTORY_READ: "inventory:read",
  INVENTORY_UPDATE: "inventory:update",
  INVENTORY_ADJUST: "inventory:adjust",
  INVENTORY_HISTORY_READ: "inventory:history:read",

  CATEGORIES_MANAGE: "categories:manage",
  COUPONS_MANAGE: "coupons:manage",
} as const;

export type PermissionKey =
  (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const PERMISSION_DESCRIPTIONS: Record<PermissionKey, string> = {
  [PERMISSIONS.USERS_READ]: "View users",
  [PERMISSIONS.USERS_CREATE]: "Create users",
  [PERMISSIONS.USERS_UPDATE]: "Update users",
  [PERMISSIONS.USERS_DELETE]: "Delete users",
  [PERMISSIONS.PRODUCTS_READ]: "View products",
  [PERMISSIONS.PRODUCTS_CREATE]: "Create products",
  [PERMISSIONS.PRODUCTS_UPDATE]: "Update products",
  [PERMISSIONS.PRODUCTS_DELETE]: "Delete products",
  [PERMISSIONS.ORDERS_READ]: "View orders",
  [PERMISSIONS.ORDERS_UPDATE]: "Update orders",
  [PERMISSIONS.PAYMENTS_READ]: "View payments and refunds",
  [PERMISSIONS.PAYMENTS_REFUND]: "Initiate payment refunds and reconciliation",
  [PERMISSIONS.INVENTORY_READ]: "View inventory",
  [PERMISSIONS.INVENTORY_UPDATE]: "Update inventory",
  [PERMISSIONS.INVENTORY_ADJUST]: "Adjust inventory",
  [PERMISSIONS.INVENTORY_HISTORY_READ]: "View inventory transaction history",
  [PERMISSIONS.CATEGORIES_MANAGE]: "Manage categories",
  [PERMISSIONS.COUPONS_MANAGE]: "Manage coupons",
};