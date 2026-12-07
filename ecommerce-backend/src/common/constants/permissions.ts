export const PERMISSIONS = {
  USERS_READ: "users:read",
  USERS_UPDATE: "users:update",
  USERS_DELETE: "users:delete",

  PRODUCTS_READ: "products:read",
  PRODUCTS_CREATE: "products:create",
  PRODUCTS_UPDATE: "products:update",
  PRODUCTS_DELETE: "products:delete",

  ORDERS_READ: "orders:read",
  ORDERS_UPDATE: "orders:update",

  INVENTORY_READ: "inventory:read",
  INVENTORY_UPDATE: "inventory:update",

  CATEGORIES_MANAGE: "categories:manage",
  COUPONS_MANAGE: "coupons:manage",
  ROLES_MANAGE: "roles:manage",
} as const;

export type PermissionKey =
  (typeof PERMISSIONS)[keyof typeof PERMISSIONS];