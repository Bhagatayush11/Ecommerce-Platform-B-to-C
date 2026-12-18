import { api } from "./api";
import type {
  AuthSession,
  LoginRequest,
  RegisterRequest,
} from "../types/auth";
import { useAuthStore } from "../store/auth.store";

export const authService = {
  async register(payload: RegisterRequest): Promise<AuthSession> {
    const { data } = await api.post<AuthSession>("/auth/register", payload);
    return data;
  },

  async login(payload: LoginRequest): Promise<AuthSession> {
    const { data } = await api.post<AuthSession>("/auth/login", payload);
    return data;
  },

  async logout(): Promise<void> {
    const refreshToken = useAuthStore.getState().refreshToken;

    try {
      if (refreshToken) {
        await api.post("/auth/logout", { refreshToken });
      }
    } finally {
      useAuthStore.getState().clearSession();
    }
  },
};
