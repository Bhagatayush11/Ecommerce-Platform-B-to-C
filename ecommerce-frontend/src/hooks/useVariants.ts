import { useQuery } from "@tanstack/react-query";
import { variantService } from "../services/variant.service";

export function useAdminAttributes() {
  return useQuery({
    queryKey: ["admin", "attributes"],
    queryFn: () => variantService.listAttributes(),
  });
}

export function useAdminProductVariants(productId: string | undefined) {
  return useQuery({
    queryKey: ["admin", "products", productId, "variants"],
    queryFn: () => variantService.listAdminProductVariants(productId ?? ""),
    enabled: Boolean(productId),
  });
}

export function usePublicProductVariants(productId: string | undefined) {
  return useQuery({
    queryKey: ["products", productId, "variants"],
    queryFn: () => variantService.listPublicProductVariants(productId ?? ""),
    enabled: Boolean(productId),
  });
}
