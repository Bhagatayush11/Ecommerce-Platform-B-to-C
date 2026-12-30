import { Prisma } from "../../../generated/prisma";
import { Decimal } from "@prisma/client/runtime/library";
import {
  buildCustomerAttributeOptions,
  type CustomerAttributeOptionDTO,
  type VariantAttributeSnapshotDTO,
  type VariantInventoryDTO,
} from "../variants/variants.dto";
import type {
  ProductListRecord,
  ProductRecord,
} from "./products.select";

export interface ProductCategoryDTO {
  name: string;
  slug: string;
  isActive: boolean;
}

export interface ProductVariantSummaryDTO {
  id: string;
  productId: string;
  sku: string;
  price: string;
  compareAtPrice: string | null;
  combinationKey: string;
  label: string;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  isDefault: boolean;
  attributes: VariantAttributeSnapshotDTO[];
  images: ProductImageSummaryDTO[];
  inventory: VariantInventoryDTO | null;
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
  hasVariants: boolean;
  attributes: CustomerAttributeOptionDTO[];
  variants: ProductVariantSummaryDTO[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductImageSummaryDTO {
  id: string;
  imageUrl: string;
  altText: string | null;
  isPrimary: boolean;
  position: number;
  variantId?: string | null;
}

export type ProductListItemDTO = Omit<
  ProductResponseDTO,
  "images" | "attributes" | "variants"
>;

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
    hasVariants: product.hasVariants,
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
  variantId?: string | null;
}): ProductImageSummaryDTO {
  return {
    id: image.id,
    imageUrl: image.imageUrl,
    altText: image.altText,
    isPrimary: image.isPrimary,
    position: image.position,
    variantId: image.variantId ?? null,
  };
}

function computeStockStatus(
  availableStock: number,
  lowStockThreshold: number,
): "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" {
  if (availableStock <= 0) return "OUT_OF_STOCK";
  if (availableStock <= lowStockThreshold) return "LOW_STOCK";
  return "IN_STOCK";
}

export function toProductResponseDTO(
  product: ProductRecord,
): ProductResponseDTO {
  const images = product.images.map(toProductImageSummary);
  const parentPrimary =
    images.find((image) => image.isPrimary && !image.variantId) ??
    images.find((image) => image.isPrimary) ??
    images[0] ??
    null;

  const variants: ProductVariantSummaryDTO[] = product.variants.map(
    (variant) => {
      const attributes: VariantAttributeSnapshotDTO[] = variant.attributes.map(
        (attr) => ({
          attributeId: attr.attribute.id,
          attributeName: attr.attribute.name,
          attributeSlug: attr.attribute.slug,
          valueId: attr.attributeValue.id,
          value: attr.attributeValue.value,
          valueSlug: attr.attributeValue.slug,
          colorHex: attr.attributeValue.colorHex,
        }),
      );
      return {
        id: variant.id,
        productId: variant.productId,
        sku: variant.sku,
        price: serializeDecimal(variant.price),
        compareAtPrice: variant.compareAtPrice
          ? serializeDecimal(variant.compareAtPrice)
          : null,
        combinationKey: variant.combinationKey,
        label: attributes.map((a) => a.value).join(" / "),
        status: variant.status,
        isDefault: variant.isDefault,
        attributes,
        images: variant.images.map(toProductImageSummary),
        inventory: variant.inventory
          ? {
              id: variant.inventory.id,
              totalStock: variant.inventory.totalStock,
              reservedStock: variant.inventory.reservedStock,
              availableStock: variant.inventory.availableStock,
              lowStockThreshold: variant.inventory.lowStockThreshold,
              stockStatus: computeStockStatus(
                variant.inventory.availableStock,
                variant.inventory.lowStockThreshold,
              ),
            }
          : null,
      };
    },
  );

  const attributes = buildCustomerAttributeOptions(
    variants.map((v) => ({
      ...v,
      images: [],
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    })),
  );

  return {
    ...toProductFields(product),
    primaryImage: parentPrimary,
    images,
    attributes,
    variants,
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
