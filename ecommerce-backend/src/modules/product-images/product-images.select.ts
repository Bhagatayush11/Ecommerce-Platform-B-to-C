import { Prisma } from "../../../generated/prisma";

export const productImageSelect = {
  id: true,
  productId: true,
  variantId: true,
  imageUrl: true,
  publicId: true,
  altText: true,
  isPrimary: true,
  position: true,
  deletionPending: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ProductImageSelect;

export const productImageWithVisibilitySelect = {
  ...productImageSelect,
  product: {
    select: {
      status: true,
      category: {
        select: {
          isActive: true,
        },
      },
    },
  },
} satisfies Prisma.ProductImageSelect;

export type ProductImageRecord = Prisma.ProductImageGetPayload<{
  select: typeof productImageSelect;
}>;

export type ProductImageWithVisibilityRecord =
  Prisma.ProductImageGetPayload<{
    select: typeof productImageWithVisibilitySelect;
  }>;
