import { Prisma } from "../../../generated/prisma";
import { Decimal } from "@prisma/client/runtime/library";
import type {
  ProductListRecord,
  ProductRecord,
} from "./products.select";

export interface ProductCategoryDTO {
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
  primaryImage: ProductImageSummaryDTO | null;
  images: ProductImageSummaryDTO[];
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  isFeatured: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductImageSummaryDTO {
  id: string;
  imageUrl: string;
  altText: string | null;
  isPrimary: boolean;
  position: number;
}

export type ProductListItemDTO = Omit<ProductResponseDTO, "images">;

export interface ProductListDTO {
  data: ProductListItemDTO[];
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

export function toProductCategoryDTO(
  value: Prisma.JsonValue,
): ProductCategoryDTO {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Stored product category snapshot is invalid.");
  }

  const { name, slug, isActive } = value;
  if (
    typeof name !== "string" ||
    typeof slug !== "string" ||
    typeof isActive !== "boolean"
  ) {
    throw new Error("Stored product category snapshot is invalid.");
  }

  return { name, slug, isActive };
}

function toProductFields(product: ProductRecord | ProductListRecord) {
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
    category: toProductCategoryDTO(product.categorySnapshot),
    status: product.status,
    isFeatured: product.isFeatured,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

function toProductImageSummary(image: {
  id: string;
  imageUrl: string;
  altText: string | null;
  isPrimary: boolean;
  position: number;
}): ProductImageSummaryDTO {
  return {
    id: image.id,
    imageUrl: image.imageUrl,
    altText: image.altText,
    isPrimary: image.isPrimary,
    position: image.position,
  };
}

export function toProductResponseDTO(
  product: ProductRecord,
): ProductResponseDTO {
  const images = product.images.map(toProductImageSummary);
  return {
    ...toProductFields(product),
    primaryImage: images.find((image) => image.isPrimary) ?? null,
    images,
  };
}

export function toProductListItemDTO(
  product: ProductListRecord,
): ProductListItemDTO {
  const primaryImage = product.images[0];
  return {
    ...toProductFields(product),
    primaryImage: primaryImage
      ? toProductImageSummary(primaryImage)
      : null,
  };
}
