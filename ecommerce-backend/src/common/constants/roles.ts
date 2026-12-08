export const ROLES = {
  CUSTOMER: "CUSTOMER",
  ADMIN: "ADMIN",
  // STAFF: "STAFF",
} as const;

export type RoleName = (typeof ROLES)[keyof typeof ROLES];