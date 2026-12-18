import { useQuery } from "@tanstack/react-query";
import type { ProductListParams } from "../types/catalog";
import { productService } from "../services/product.service";

export function useProducts(params: ProductListParams) {
  return useQuery({
    queryKey: ["products", "list", params],
    queryFn: () => productService.list(params),
  });
}

export function useProductBySlug(slug: string) {
  return useQuery({
    queryKey: ["products", "detail", slug],
    queryFn: () => productService.getBySlug(slug),
    enabled: slug.length > 0,
  });
}

export function useFeaturedProducts(limit: number) {
  return useQuery({
    queryKey: ["products", "featured", { limit }],
    queryFn: () => productService.featured({ page: 1, limit }),
  });
}

export function useLatestProducts(limit: number) {
  return useQuery({
    queryKey: ["products", "latest", { limit }],
    queryFn: () =>
      productService.list({
        page: 1,
        limit,
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
  });
}
