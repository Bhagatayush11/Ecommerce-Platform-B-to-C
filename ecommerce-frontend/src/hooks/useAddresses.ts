import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AddressInput } from "../types/auth";
import { addressService } from "../services/address.service";
import { userProfileQueryKey } from "./useUserProfile";

export const addressesQueryKey = ["user", "addresses"] as const;

export function useAddresses(enabled = true) {
  return useQuery({
    queryKey: addressesQueryKey,
    queryFn: addressService.list,
    enabled,
  });
}

function useInvalidateUserData() {
  const queryClient = useQueryClient();

  return async function invalidateUserData() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: addressesQueryKey }),
      queryClient.invalidateQueries({ queryKey: userProfileQueryKey }),
    ]);
  };
}

export function useCreateAddress() {
  const invalidateUserData = useInvalidateUserData();

  return useMutation({
    mutationFn: (payload: AddressInput) => addressService.create(payload),
    onSuccess: invalidateUserData,
  });
}

export function useUpdateAddress() {
  const invalidateUserData = useInvalidateUserData();

  return useMutation({
    mutationFn: ({
      addressId,
      payload,
    }: {
      addressId: string;
      payload: AddressInput;
    }) => addressService.update(addressId, payload),
    onSuccess: invalidateUserData,
  });
}

export function useDeleteAddress() {
  const invalidateUserData = useInvalidateUserData();

  return useMutation({
    mutationFn: (addressId: string) => addressService.delete(addressId),
    onSuccess: invalidateUserData,
  });
}
