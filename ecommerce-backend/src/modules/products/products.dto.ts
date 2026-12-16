import { Decimal } from "@prisma/client/runtime/library";
import type { ProductRecord } from "./products.select";

export interface ProductCategoryDTO {
  id: number;
  name: string;
  slug: string;
  isActive: boolean;
}

export interface ProductResponseDTO {
  id: string;
  name: string;
  slug: string;
  sku: string;
  description: string | null;
  shortDescription: string | null;
  brand: string | null;
  price: string;
  compareAtPrice: string | null;
  categoryId: number;
  category: ProductCategoryDTO;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  isFeatured: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductListDTO {
  data: ProductResponseDTO[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

function serializeDecimal(value: Decimal): string {
  return value.toFixed(2);
}

export function toProductResponseDTO(
  product: ProductRecord,
): ProductResponseDTO {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    description: product.description,
    shortDescription: product.shortDescription,
    brand: product.brand,
    price: serializeDecimal(product.price),
    compareAtPrice: product.compareAtPrice
      ? serializeDecimal(product.compareAtPrice)
      : null,
    categoryId: product.categoryId,
    category: {
      id: product.category.id,
      name: product.category.name,
      slug: product.category.slug,
      isActive: product.category.isActive,
    },
    status: product.status,
    isFeatured: product.isFeatured,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}
