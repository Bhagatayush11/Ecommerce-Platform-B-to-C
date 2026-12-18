import { api } from "./api";
import type {
  UpdateProfileRequest,
  UserProfile,
  AuthUser,
} from "../types/auth";

export const userService = {
  async getCurrentUser(): Promise<UserProfile> {
    const { data } = await api.get<UserProfile>("/users/me");
    return data;
  },

  async updateProfile(payload: UpdateProfileRequest): Promise<AuthUser> {
    const { data } = await api.patch<AuthUser>("/users/me", payload);
    return data;
  },
};
