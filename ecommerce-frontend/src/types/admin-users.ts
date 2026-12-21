import type { Address } from "./auth";

export type AdminUserRoleName = "ADMIN" | "USER";
export type AdminUserStatus = "ACTIVE" | "INACTIVE" | "DELETED";

export interface AdminUserRole {
  assignedAt: string;
  role: {
    id: string;
    name: AdminUserRoleName;
    description: string | null;
    permissions: Array<{
      id: string;
      key: string;
      description: string | null;
    }>;
  };
}

export interface AdminUser {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
  phone: string | null;
  status: AdminUserStatus;
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
  roles: AdminUserRole[];
}

export interface AdminUserDetails extends AdminUser {
  addresses: Address[];
}

export interface AdminUserListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: Exclude<AdminUserStatus, "DELETED">;
  role?: AdminUserRoleName;
  sortBy?: "createdAt" | "name";
  sortOrder?: "asc" | "desc";
}

export interface AdminUserListResponse {
  data: AdminUser[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CreateAdminUserPayload {
  firstName: string;
  lastName?: string;
  email: string;
  password: string;
  role: AdminUserRoleName;
}

export interface UpdateAdminUserPayload {
  firstName?: string;
  lastName?: string | null;
  email?: string;
  role?: AdminUserRoleName;
}
