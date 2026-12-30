export type ProductAttributeStatus = "ACTIVE" | "INACTIVE";
export type ProductVariantStatus = "ACTIVE" | "INACTIVE" | "ARCHIVED";
export type VariantStockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

export interface AttributeValue {
  id: string;
  attributeId: string;
  value: string;
  slug: string;
  colorHex: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductAttribute {
  id: string;
  name: string;
  slug: string;
  status: ProductAttributeStatus;
  values: AttributeValue[];
  createdAt: string;
  updatedAt: string;
}

export interface VariantAttributeSnapshot {
  attributeId: string;
  attributeName: string;
  attributeSlug?: string;
  valueId: string;
  value: string;
  valueSlug?: string;
  colorHex: string | null;
}

export interface VariantImage {
  id: string;
  imageUrl: string;
  altText: string | null;
  isPrimary: boolean;
  position: number;
  variantId?: string | null;
}

export interface VariantInventory {
  id: string;
  totalStock: number;
  reservedStock: number;
  availableStock: number;
  lowStockThreshold: number;
  stockStatus: VariantStockStatus;
}

export interface ProductVariant {
  id: string;
  productId: string;
  sku: string;
  price: string;
  compareAtPrice: string | null;
  combinationKey: string;
  label: string;
  status: ProductVariantStatus;
  isDefault: boolean;
  attributes: VariantAttributeSnapshot[];
  images: VariantImage[];
  inventory: VariantInventory | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomerAttributeOption {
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

export interface ProductVariantsPayload {
  productId: string;
  hasVariants: boolean;
  attributes: CustomerAttributeOption[];
  variants: ProductVariant[];
}

export interface GeneratedCombination {
  combinationKey: string;
  label: string;
  suggestedSku: string;
  attributeValueIds: string[];
  attributes: VariantAttributeSnapshot[];
}

export interface CreateAttributePayload {
  name: string;
  slug?: string;
  status?: ProductAttributeStatus;
}

export interface CreateAttributeValuePayload {
  value: string;
  slug?: string;
  colorHex?: string | null;
}

export interface GenerateCombinationsPayload {
  attributes: Array<{
    attributeId: string;
    valueIds: string[];
  }>;
}

export interface CreateVariantItemPayload {
  sku: string;
  price: string;
  compareAtPrice?: string | null;
  attributeValueIds: string[];
  initialStock?: number;
  lowStockThreshold?: number;
  status?: "ACTIVE" | "INACTIVE";
  isDefault?: boolean;
}

export interface UpdateVariantPayload {
  sku?: string;
  price?: string;
  compareAtPrice?: string | null;
  attributeValueIds?: string[];
  status?: ProductVariantStatus;
  isDefault?: boolean;
}
