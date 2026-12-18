import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UpdateProfileRequest } from "../types/auth";
import { userService } from "../services/user.service";

export const userProfileQueryKey = ["user", "profile"] as const;

export function useUserProfile() {
  return useQuery({
    queryKey: userProfileQueryKey,
    queryFn: userService.getCurrentUser,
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
