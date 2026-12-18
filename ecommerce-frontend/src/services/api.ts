import axios, { type InternalAxiosRequestConfig } from "axios";
import { SESSION_EXPIRED_EVENT } from "../constants/auth.constants";
import type { AuthSession } from "../types/auth";
import { toApiError } from "../utils/api-error";
import { useAuthStore } from "../store/auth.store";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api";

export const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 15_000,
  headers: { Accept: "application/json" },
});

api.interceptors.request.use((config) => {
  const accessToken = useAuthStore.getState().accessToken;
  if (accessToken) config.headers.set("Authorization", `Bearer ${accessToken}`);
  return config;
});

type RetriableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

let refreshRequest: Promise<string> | null = null;

function isAuthEndpoint(url: string | undefined) {
  return ["/auth/login", "/auth/register", "/auth/refresh", "/auth/logout"].some(
    (endpoint) => url?.endsWith(endpoint),
  );
}

async function refreshAccessToken(refreshToken: string): Promise<string> {
  const { data } = await api.post<AuthSession>("/auth/refresh", {
    refreshToken,
  });
  useAuthStore.getState().updateTokens(data);
  return data.accessToken;
}

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error)) return Promise.reject(toApiError(error));

    const originalRequest = error.config as
      | RetriableRequestConfig
      | undefined;
    const canRefresh =
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthEndpoint(originalRequest.url);
    const currentRefreshToken = useAuthStore.getState().refreshToken;

    if (!canRefresh || !currentRefreshToken) {
      return Promise.reject(toApiError(error));
    }

    originalRequest._retry = true;

    try {
      if (!refreshRequest) {
        refreshRequest = refreshAccessToken(currentRefreshToken).finally(() => {
          refreshRequest = null;
        });
      }

      const accessToken = await refreshRequest;
      originalRequest.headers.set("Authorization", `Bearer ${accessToken}`);
      return api.request(originalRequest);
    } catch (refreshError) {
      const normalizedError = toApiError(refreshError);
      if (normalizedError.status === 400 || normalizedError.status === 401) {
        useAuthStore.getState().clearSession();
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
        }
      }
      return Promise.reject(normalizedError);
    }
  },
);
