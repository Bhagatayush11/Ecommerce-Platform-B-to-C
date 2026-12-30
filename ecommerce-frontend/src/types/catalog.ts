import type {
  CustomerAttributeOption,
  ProductVariant,
} from "./variant";

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  parentId: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductCategory {
  name: string;
  slug: string;
  isActive: boolean;
}

export interface ProductImageSummary {
  id: string;
  imageUrl: string;
  altText: string | null;
  isPrimary: boolean;
  position: number;
  variantId?: string | null;
}

export interface ProductImage extends ProductImageSummary {
  productId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductImageListResponse {
  data: ProductImage[];
}

export interface ProductImageUpdatePayload {
  altText?: string | null;
}

export interface ProductListItem {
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
  category: ProductCategory;
  primaryImage: ProductImageSummary | null;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  isFeatured: boolean;
  hasVariants?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductDetail extends ProductListItem {
  images: ProductImageSummary[];
  attributes?: CustomerAttributeOption[];
  variants?: ProductVariant[];
}

export type ProductStatus = ProductListItem["status"];

export interface ProductWritePayload {
  name: string;
  slug?: string;
  sku: string;
  description: string | null;
  shortDescription: string | null;
  brand: string | null;
  price: string;
  compareAtPrice: string | null;
  categoryId: number;
  status: ProductStatus;
  isFeatured: boolean;
}

export type ProductUpdatePayload = Partial<ProductWritePayload>;

export interface CategoryWritePayload {
  name: string;
  slug?: string;
  description: string | null;
  imageUrl: string | null;
  parentId: number | null;
  isActive: boolean;
}

export type CategoryUpdatePayload = Partial<CategoryWritePayload>;

export interface ActionResponse {
  success: boolean;
  message: string;
  data: null;
}

export interface CategoryListParams {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  parentId?: number | null;
  sortBy?: "name" | "createdAt" | "updatedAt";
  sortOrder?: "asc" | "desc";
}

export interface ProductListParams {
  page?: number;
  limit?: number;
  search?: string;
  sku?: string;
  categoryId?: number;
  status?: ProductListItem["status"];
  brand?: string;
  minPrice?: string;
  maxPrice?: string;
  isFeatured?: boolean;
  sortBy?: "price" | "name" | "createdAt" | "updatedAt";
  sortOrder?: "asc" | "desc";
}
