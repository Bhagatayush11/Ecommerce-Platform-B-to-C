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
  status: true,
  isFeatured: true,
  createdAt: true,
  updatedAt: true,
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
      isActive: true,
    },
  },
} satisfies Omit<Prisma.ProductSelect, "images">;

const productImageSummarySelect = {
  id: true,
  imageUrl: true,
  altText: true,
  isPrimary: true,
  position: true,
} satisfies Prisma.ProductImageSelect;

export const productListSelect = {
  ...productBaseSelect,
  images: {
    where: { isPrimary: true, deletionPending: false },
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
} satisfies Prisma.ProductSelect;

export type ProductRecord = Prisma.ProductGetPayload<{
  select: typeof productSelect;
}>;

export type ProductListRecord = Prisma.ProductGetPayload<{
  select: typeof productListSelect;
}>;
