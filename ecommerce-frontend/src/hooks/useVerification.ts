import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authService } from "../services/auth.service";
import { useAuthStore } from "../store/auth.store";
import type {
  AuthUser,
  SendPhoneVerificationRequest,
  UserProfile,
} from "../types/auth";
import { userProfileQueryKey } from "./useUserProfile";

function syncUserInStore(updatedUser: AuthUser) {
  const current = useAuthStore.getState().user;
  if (!current) return;
  const merged = {
    ...current,
    ...updatedUser,
    roles: updatedUser.roles ?? current.roles ?? [],
    addresses: updatedUser.addresses ?? current.addresses ?? [],
  } as UserProfile;
  useAuthStore.getState().setUser(merged);
}

export function useSendEmailVerification() {
  return useMutation({
    mutationFn: () => authService.sendEmailVerification(),
  });
}

export function useResendEmailVerification() {
  return useMutation({
    mutationFn: () => authService.resendEmailVerification(),
  });
}

export function useVerifyEmail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (otp: string) => authService.verifyEmail({ otp }),
    onSuccess: async (data) => {
      syncUserInStore(data.user);
      await queryClient.invalidateQueries({ queryKey: userProfileQueryKey });
    },
  });
}

export function useSendPhoneVerification() {
  return useMutation({
    mutationFn: (payload: SendPhoneVerificationRequest = {}) =>
      authService.sendPhoneVerification(payload),
  });
}

export function useResendPhoneVerification() {
  return useMutation({
    mutationFn: (payload: SendPhoneVerificationRequest = {}) =>
      authService.resendPhoneVerification(payload),
  });
}

export function useVerifyPhone() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (otp: string) => authService.verifyPhone({ otp }),
    onSuccess: async (data) => {
      syncUserInStore(data.user);
      await queryClient.invalidateQueries({ queryKey: userProfileQueryKey });
    },
  });
}
