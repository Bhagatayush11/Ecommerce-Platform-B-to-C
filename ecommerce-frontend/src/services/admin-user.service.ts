import { api } from "./api";
import type {
  AdminUser,
  AdminUserDetails,
  AdminUserListParams,
  AdminUserListResponse,
  AdminUserStatus,
  CreateAdminUserPayload,
  UpdateAdminUserPayload,
} from "../types/admin-users";

export const adminUserService = {
  async list(params: AdminUserListParams): Promise<AdminUserListResponse> {
    const { data } = await api.get<AdminUserListResponse>("/admin/users", {
      params,
    });
    return data;
  },

  async getById(id: string): Promise<AdminUserDetails> {
    const { data } = await api.get<AdminUserDetails>(
      `/admin/users/${encodeURIComponent(id)}`,
    );
    return data;
  },

  async create(payload: CreateAdminUserPayload): Promise<AdminUser> {
    const { data } = await api.post<AdminUser>("/admin/users", payload);
    return data;
  },

  async update(
    id: string,
    payload: UpdateAdminUserPayload,
  ): Promise<AdminUser> {
    const { data } = await api.patch<AdminUser>(
      `/admin/users/${encodeURIComponent(id)}`,
      payload,
    );
    return data;
  },

  async updateStatus(
    id: string,
    status: Exclude<AdminUserStatus, "DELETED">,
  ): Promise<AdminUser> {
    const { data } = await api.patch<AdminUser>(
      `/admin/users/${encodeURIComponent(id)}/status`,
      { status },
    );
    return data;
  },

  async delete(id: string): Promise<AdminUser> {
    const { data } = await api.delete<AdminUser>(
      `/admin/users/${encodeURIComponent(id)}`,
    );
    return data;
  },
};
