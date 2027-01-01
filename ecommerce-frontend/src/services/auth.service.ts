import { api } from "./api";
import type {
  AuthSession,
  LoginRequest,
  RegisterRequest,
  SendPhoneVerificationRequest,
  SendVerificationResponse,
  VerifyOtpRequest,
  VerifyOtpResponse,
} from "../types/auth";
import { useAuthStore } from "../store/auth.store";
import { toApiError } from "../utils/api-error";

let sessionRestoreRequest: Promise<AuthSession | null> | null = null;

export const authService = {
  async register(payload: RegisterRequest): Promise<AuthSession> {
    const { data } = await api.post<AuthSession>("/auth/register", payload);
    return data;
  },

  async login(payload: LoginRequest): Promise<AuthSession> {
    const { data } = await api.post<AuthSession>("/auth/login", payload);
    return data;
  },

  restoreSession(): Promise<AuthSession | null> {
    if (!sessionRestoreRequest) {
      sessionRestoreRequest = api
        .post<AuthSession>("/auth/refresh", {})
        .then(({ data }) => data)
        .catch((error: unknown) => {
          const apiError = toApiError(error);
          if (apiError.status === 400 || apiError.status === 401) return null;
          sessionRestoreRequest = null;
          throw apiError;
        });
    }

    return sessionRestoreRequest;
  },

  async logout(): Promise<void> {
    try {
      await api.post("/auth/logout", {});
    } finally {
      useAuthStore.getState().clearSession();
    }
  },

  async sendEmailVerification(): Promise<SendVerificationResponse> {
    const { data } = await api.post<SendVerificationResponse>(
      "/auth/email/send-verification",
      {},
    );
    return data;
  },

  async resendEmailVerification(): Promise<SendVerificationResponse> {
    const { data } = await api.post<SendVerificationResponse>(
      "/auth/email/resend-verification",
      {},
    );
    return data;
  },

  async verifyEmail(payload: VerifyOtpRequest): Promise<VerifyOtpResponse> {
    const { data } = await api.post<VerifyOtpResponse>(
      "/auth/email/verify",
      payload,
    );
    return data;
  },

  async sendPhoneVerification(
    payload: SendPhoneVerificationRequest = {},
  ): Promise<SendVerificationResponse> {
    const { data } = await api.post<SendVerificationResponse>(
      "/auth/phone/send-verification",
      payload,
    );
    return data;
  },

  async resendPhoneVerification(
    payload: SendPhoneVerificationRequest = {},
  ): Promise<SendVerificationResponse> {
    const { data } = await api.post<SendVerificationResponse>(
      "/auth/phone/resend-verification",
      payload,
    );
    return data;
  },

  async verifyPhone(payload: VerifyOtpRequest): Promise<VerifyOtpResponse> {
    const { data } = await api.post<VerifyOtpResponse>(
      "/auth/phone/verify",
      payload,
    );
    return data;
  },
};
