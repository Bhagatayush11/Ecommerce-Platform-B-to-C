import type {
  ProductAttributeStatus,
  ProductVariantStatus,
} from "../../../generated/prisma";
import type {
  AttributeValueRecord,
  AttributeWithValuesRecord,
  VariantRecord,
} from "./variants.select";

export interface AttributeValueDTO {
  id: string;
  attributeId: string;
  value: string;
  slug: string;
  colorHex: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductAttributeDTO {
  id: string;
  name: string;
  slug: string;
  status: ProductAttributeStatus;
  values: AttributeValueDTO[];
  createdAt: Date;
  updatedAt: Date;
}

export interface VariantAttributeSnapshotDTO {
  attributeId: string;
  attributeName: string;
  attributeSlug: string;
  valueId: string;
  value: string;
  valueSlug: string;
  colorHex: string | null;
}

export interface VariantImageDTO {
  id: string;
  imageUrl: string;
  altText: string | null;
  isPrimary: boolean;
  position: number;
  variantId: string | null;
}

export interface VariantInventoryDTO {
  id: string;
  totalStock: number;
  reservedStock: number;
  availableStock: number;
  lowStockThreshold: number;
  stockStatus: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
}

export interface ProductVariantDTO {
  id: string;
  productId: string;
  sku: string;
  price: string;
  compareAtPrice: string | null;
  combinationKey: string;
  label: string;
  status: ProductVariantStatus;
  isDefault: boolean;
  attributes: VariantAttributeSnapshotDTO[];
  images: VariantImageDTO[];
  inventory: VariantInventoryDTO | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CustomerAttributeOptionDTO {
  id: string;
  name: string;
  slug: string;
  values: Array<{
    id: string;
    value: string;
    slug: string;
    colorHex: string | null;
  }>;
}

export interface ProductVariantsPayloadDTO {
  productId: string;
  hasVariants: boolean;
  attributes: CustomerAttributeOptionDTO[];
  variants: ProductVariantDTO[];
}

export interface GeneratedCombinationDTO {
  combinationKey: string;
  label: string;
  suggestedSku: string;
  attributeValueIds: string[];
  attributes: VariantAttributeSnapshotDTO[];
}

export function buildCombinationKey(attributeValueIds: string[]): string {
  return [...new Set(attributeValueIds)].sort().join("|");
}

function computeVariantStockStatus(
  availableStock: number,
  lowStockThreshold: number,
): "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" {
  if (availableStock <= 0) return "OUT_OF_STOCK";
  if (availableStock <= lowStockThreshold) return "LOW_STOCK";
  return "IN_STOCK";
}

export function toAttributeValueDTO(
  record: AttributeValueRecord,
): AttributeValueDTO {
  return {
    id: record.id,
    attributeId: record.attributeId,
    value: record.value,
    slug: record.slug,
    colorHex: record.colorHex,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function toProductAttributeDTO(
  record: AttributeWithValuesRecord,
): ProductAttributeDTO {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    status: record.status,
    values: record.values.map(toAttributeValueDTO),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function toProductVariantDTO(record: VariantRecord): ProductVariantDTO {
  const attributes: VariantAttributeSnapshotDTO[] = record.attributes.map(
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

  const label = attributes.map((a) => a.value).join(" / ");

  const inventory: VariantInventoryDTO | null = record.inventory
    ? {
        id: record.inventory.id,
        totalStock: record.inventory.totalStock,
        reservedStock: record.inventory.reservedStock,
        availableStock: record.inventory.availableStock,
        lowStockThreshold: record.inventory.lowStockThreshold,
        stockStatus: computeVariantStockStatus(
          record.inventory.availableStock,
          record.inventory.lowStockThreshold,
        ),
      }
    : null;

  return {
    id: record.id,
    productId: record.productId,
    sku: record.sku,
    price: record.price.toFixed(2),
    compareAtPrice: record.compareAtPrice
      ? record.compareAtPrice.toFixed(2)
      : null,
    combinationKey: record.combinationKey,
    label,
    status: record.status,
    isDefault: record.isDefault,
    attributes,
    images: record.images.map((img) => ({
      id: img.id,
      imageUrl: img.imageUrl,
      altText: img.altText,
      isPrimary: img.isPrimary,
      position: img.position,
      variantId: img.variantId,
    })),
    inventory,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function buildCustomerAttributeOptions(
  variants: ProductVariantDTO[],
): CustomerAttributeOptionDTO[] {
  const map = new Map<
    string,
    {
      id: string;
      name: string;
      slug: string;
      values: Map<
        string,
        { id: string; value: string; slug: string; colorHex: string | null }
      >;
    }
  >();

  for (const variant of variants) {
    for (const attr of variant.attributes) {
      let entry = map.get(attr.attributeId);
      if (!entry) {
        entry = {
          id: attr.attributeId,
          name: attr.attributeName,
          slug: attr.attributeSlug,
          values: new Map(),
        };
        map.set(attr.attributeId, entry);
      }
      if (!entry.values.has(attr.valueId)) {
        entry.values.set(attr.valueId, {
          id: attr.valueId,
          value: attr.value,
          slug: attr.valueSlug,
          colorHex: attr.colorHex,
        });
      }
    }
  }

  return Array.from(map.values()).map((entry) => ({
    id: entry.id,
    name: entry.name,
    slug: entry.slug,
    values: Array.from(entry.values.values()),
  }));
}
