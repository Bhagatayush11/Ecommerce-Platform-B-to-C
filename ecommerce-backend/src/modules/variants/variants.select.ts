import { Prisma } from "../../../generated/prisma";

export const attributeValueSelect = {
  id: true,
  attributeId: true,
  value: true,
  slug: true,
  colorHex: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ProductAttributeValueSelect;

export const attributeWithValuesSelect = {
  id: true,
  name: true,
  slug: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  values: {
    orderBy: [{ value: "asc" }],
    select: attributeValueSelect,
  },
} satisfies Prisma.ProductAttributeSelect;

export const variantImageSelect = {
  id: true,
  imageUrl: true,
  altText: true,
  isPrimary: true,
  position: true,
  variantId: true,
} satisfies Prisma.ProductImageSelect;

export const variantSelect = {
  id: true,
  productId: true,
  sku: true,
  price: true,
  compareAtPrice: true,
  combinationKey: true,
  status: true,
  isDefault: true,
  createdAt: true,
  updatedAt: true,
  attributes: {
    orderBy: [{ attribute: { name: "asc" } }],
    select: {
      attributeId: true,
      attributeValueId: true,
      attribute: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
      attributeValue: {
        select: {
          id: true,
          value: true,
          slug: true,
          colorHex: true,
        },
      },
    },
  },
  images: {
    where: { deletionPending: false },
    orderBy: [{ isPrimary: "desc" }, { position: "asc" }, { createdAt: "asc" }],
    select: variantImageSelect,
  },
  inventory: {
    select: {
      id: true,
      totalStock: true,
      reservedStock: true,
      availableStock: true,
      lowStockThreshold: true,
    },
  },
} satisfies Prisma.ProductVariantSelect;

export type AttributeValueRecord = Prisma.ProductAttributeValueGetPayload<{
  select: typeof attributeValueSelect;
}>;

export type AttributeWithValuesRecord = Prisma.ProductAttributeGetPayload<{
  select: typeof attributeWithValuesSelect;
}>;

export type VariantRecord = Prisma.ProductVariantGetPayload<{
  select: typeof variantSelect;
}>;
