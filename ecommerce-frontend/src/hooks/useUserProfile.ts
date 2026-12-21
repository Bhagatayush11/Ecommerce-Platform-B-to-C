import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UpdateProfileRequest } from "../types/auth";
import { userService } from "../services/user.service";

export const userProfileQueryKey = ["user", "profile"] as const;

export function useUserProfile(enabled = true) {
  return useQuery({
    queryKey: userProfileQueryKey,
    queryFn: userService.getCurrentUser,
    enabled,
  });
}

export function useUpdateUserProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateProfileRequest) =>
      userService.updateProfile(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: userProfileQueryKey });
    },
  });
}
