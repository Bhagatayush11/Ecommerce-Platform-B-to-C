import { Prisma } from "../../../generated/prisma";

const productBaseSelect = {
  id: true,
  name: true,
  slug: true,
  sku: true,
  description: true,
  shortDescription: true,
  brand: true,
  price: true,
  compareAtPrice: true,
  categoryId: true,
  categorySnapshot: true,
  status: true,
  isFeatured: true,
  hasVariants: true,
  createdAt: true,
  updatedAt: true,
} satisfies Omit<Prisma.ProductSelect, "images">;

const productImageSummarySelect = {
  id: true,
  imageUrl: true,
  altText: true,
  isPrimary: true,
  position: true,
  variantId: true,
} satisfies Prisma.ProductImageSelect;

export const productListSelect = {
  ...productBaseSelect,
  images: {
    where: { isPrimary: true, deletionPending: false, variantId: null },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    take: 1,
    select: productImageSummarySelect,
  },
} satisfies Prisma.ProductSelect;

export const productSelect = {
  ...productBaseSelect,
  images: {
    where: { deletionPending: false },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: productImageSummarySelect,
  },
  variants: {
    where: { status: "ACTIVE" },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    select: {
      id: true,
      productId: true,
      sku: true,
      price: true,
      compareAtPrice: true,
      combinationKey: true,
      status: true,
      isDefault: true,
      attributes: {
        orderBy: [{ attribute: { name: "asc" } }],
        select: {
          attribute: { select: { id: true, name: true, slug: true } },
          attributeValue: {
            select: { id: true, value: true, slug: true, colorHex: true },
          },
        },
      },
      images: {
        where: { deletionPending: false },
        orderBy: [{ isPrimary: "desc" }, { position: "asc" }],
        select: productImageSummarySelect,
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
    },
  },
} satisfies Prisma.ProductSelect;

export type ProductRecord = Prisma.ProductGetPayload<{
  select: typeof productSelect;
}>;

export type ProductListRecord = Prisma.ProductGetPayload<{
  select: typeof productListSelect;
}>;
