import { useQuery } from "@tanstack/react-query";
import type { CategoryListParams } from "../types/catalog";
import { categoryService } from "../services/category.service";

export function useCategories(params: CategoryListParams = {}) {
  return useQuery({
    queryKey: ["categories", "list", params],
    queryFn: () => categoryService.list(params),
  });
}

export function useCategoryBySlug(slug: string) {
  return useQuery({
    queryKey: ["categories", "detail", slug],
    queryFn: () => categoryService.getBySlug(slug),
    enabled: slug.length > 0,
  });
}
