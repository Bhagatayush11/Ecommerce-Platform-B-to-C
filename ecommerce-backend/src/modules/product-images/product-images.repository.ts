import { Prisma, PrismaClient } from "../../../generated/prisma";
import type { UpdateProductImageInput } from "./product-images.validation";
import {
  productImageSelect,
  productImageWithVisibilitySelect,
  ProductImageRecord,
  ProductImageWithVisibilityRecord,
} from "./product-images.select";

export class ProductImageLimitExceededError extends Error {
  constructor() {
    super("The product image limit has been reached.");
    this.name = "ProductImageLimitExceededError";
  }
}

export class ProductImageProductNotFoundError extends Error {
  constructor() {
    super("The product does not exist.");
    this.name = "ProductImageProductNotFoundError";
  }
}

export class ProductImageOwnershipError extends Error {
  constructor() {
    super("One or more images do not belong to this product.");
    this.name = "ProductImageOwnershipError";
  }
}

export interface UploadedProductImage {
  imageUrl: string;
  publicId: string;
  altText: string | null;
}

export interface PendingProductImageDeletion {
  image: ProductImageRecord;
  wasPrimary: boolean;
  wasAlreadyPending: boolean;
}

export class ProductImageRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findProductContext(productId: string): Promise<{
    id: string;
    slug: string;
    status: "DRAFT" | "ACTIVE" | "ARCHIVED";
    category: { isActive: boolean };
  } | null> {
    return this.prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        slug: true,
        status: true,
        category: { select: { isActive: true } },
      },
    });
  }

  findManyByProductId(productId: string): Promise<ProductImageRecord[]> {
    return this.prisma.productImage.findMany({
      where: { productId, deletionPending: false },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: productImageSelect,
    });
  }

  findById(imageId: string): Promise<ProductImageRecord | null> {
    return this.prisma.productImage.findFirst({
      where: { id: imageId, deletionPending: false },
      select: productImageSelect,
    });
  }

  findByIdWithVisibility(
    imageId: string,
  ): Promise<ProductImageWithVisibilityRecord | null> {
    return this.prisma.productImage.findFirst({
      where: { id: imageId, deletionPending: false },
      select: productImageWithVisibilitySelect,
    });
  }

  async countByProductId(productId: string): Promise<number> {
    return this.prisma.productImage.count({
      where: { productId, deletionPending: false },
    });
  }

  async countOtherReferences(
    publicId: string,
    excludingImageId: string,
  ): Promise<number> {
    return this.prisma.productImage.count({
      where: {
        publicId,
        id: { not: excludingImageId },
      },
    });
  }

  createUploadedImages(
    productId: string,
    images: UploadedProductImage[],
    maxImagesPerProduct: number,
  ): Promise<ProductImageRecord[]> {
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.lockProduct(tx, productId))) {
        throw new ProductImageProductNotFoundError();
      }

      const where = { productId, deletionPending: false };
      const existingCount = await tx.productImage.count({ where });
      if (existingCount + images.length > maxImagesPerProduct) {
        throw new ProductImageLimitExceededError();
      }

      const [{ _max }, primaryImage] = await Promise.all([
        tx.productImage.aggregate({
          where,
          _max: { position: true },
        }),
        tx.productImage.findFirst({
          where: { ...where, isPrimary: true },
          select: { id: true },
        }),
      ]);
      const firstPosition = (_max.position ?? -1) + 1;
      const created: ProductImageRecord[] = [];

      for (const [index, image] of images.entries()) {
        created.push(
          await tx.productImage.create({
            data: {
              productId,
              imageUrl: image.imageUrl,
              publicId: image.publicId,
              altText: image.altText,
              position: firstPosition + index,
              isPrimary: !primaryImage && index === 0,
            },
            select: productImageSelect,
          }),
        );
      }

      return created;
    });
  }

  updateImage(
    imageId: string,
    data: UpdateProductImageInput,
  ): Promise<ProductImageRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const beforeLock = await tx.productImage.findFirst({
        where: { id: imageId, deletionPending: false },
        select: { productId: true },
      });
      if (!beforeLock) return null;
      if (!(await this.lockProduct(tx, beforeLock.productId))) return null;

      const images = await tx.productImage.findMany({
        where: { productId: beforeLock.productId, deletionPending: false },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true },
      });
      const imageIndex = images.findIndex((image) => image.id === imageId);
      if (imageIndex < 0) return null;

      if (data.position !== undefined) {
        const orderedIds = images.map((image) => image.id);
        orderedIds.splice(imageIndex, 1);
        orderedIds.splice(
          Math.min(data.position, orderedIds.length),
          0,
          imageId,
        );
        await this.updatePositions(tx, orderedIds);
      }

      if (data.variantId) {
        const variant = await tx.productVariant.findFirst({
          where: { id: data.variantId, productId: beforeLock.productId },
          select: { id: true },
        });
        if (!variant) {
          throw new ProductImageOwnershipError();
        }
      }

      return tx.productImage.update({
        where: { id: imageId },
        data: {
          ...(data.altText !== undefined ? { altText: data.altText } : {}),
          ...(data.variantId !== undefined
            ? { variantId: data.variantId }
            : {}),
        },
        select: productImageSelect,
      });
    });
  }

  setPrimary(
    productId: string,
    imageId: string,
  ): Promise<ProductImageRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.lockProduct(tx, productId))) return null;

      const image = await tx.productImage.findFirst({
        where: { id: imageId, productId, deletionPending: false },
        select: { id: true },
      });
      if (!image) return null;

      await tx.productImage.updateMany({
        where: { productId, isPrimary: true },
        data: { isPrimary: false },
      });
      return tx.productImage.update({
        where: { id: imageId },
        data: { isPrimary: true },
        select: productImageSelect,
      });
    });
  }

  reorder(
    productId: string,
    imageIds: string[],
  ): Promise<ProductImageRecord[]> {
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.lockProduct(tx, productId))) {
        throw new ProductImageProductNotFoundError();
      }

      const currentImages = await tx.productImage.findMany({
        where: { productId, deletionPending: false },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true },
      });
      const currentIds = new Set(currentImages.map((image) => image.id));
      if (
        currentImages.length !== imageIds.length ||
        imageIds.some((id) => !currentIds.has(id))
      ) {
        throw new ProductImageOwnershipError();
      }

      await this.updatePositions(tx, imageIds);
      return tx.productImage.findMany({
        where: { productId, deletionPending: false },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: productImageSelect,
      });
    });
  }

  markDeletionPending(
    imageId: string,
  ): Promise<PendingProductImageDeletion | null> {
    return this.prisma.$transaction(async (tx) => {
      const beforeLock = await tx.productImage.findUnique({
        where: { id: imageId },
        select: { productId: true },
      });
      if (!beforeLock) return null;
      if (!(await this.lockProduct(tx, beforeLock.productId))) return null;

      const image = await tx.productImage.findUnique({
        where: { id: imageId },
        select: productImageSelect,
      });
      if (!image) return null;
      if (image.deletionPending) {
        return {
          image,
          wasPrimary: false,
          wasAlreadyPending: true,
        };
      }

      const wasPrimary = image.isPrimary;
      if (wasPrimary) {
        const nextPrimary = await tx.productImage.findFirst({
          where: {
            productId: image.productId,
            id: { not: image.id },
            deletionPending: false,
          },
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
          select: { id: true },
        });
        await tx.productImage.update({
          where: { id: imageId },
          data: { isPrimary: false, deletionPending: true },
        });
        if (nextPrimary) {
          await tx.productImage.update({
            where: { id: nextPrimary.id },
            data: { isPrimary: true },
          });
        }
      } else {
        await tx.productImage.update({
          where: { id: imageId },
          data: { deletionPending: true },
        });
      }

      const pendingImage = await tx.productImage.findUniqueOrThrow({
        where: { id: imageId },
        select: productImageSelect,
      });
      return {
        image: pendingImage,
        wasPrimary,
        wasAlreadyPending: false,
      };
    });
  }

  restoreDeletion(
    imageId: string,
    wasPrimary: boolean,
  ): Promise<ProductImageRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const pending = await tx.productImage.findUnique({
        where: { id: imageId },
        select: { productId: true },
      });
      if (!pending) return null;
      if (!(await this.lockProduct(tx, pending.productId))) return null;

      if (wasPrimary) {
        await tx.productImage.updateMany({
          where: { productId: pending.productId, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      return tx.productImage.update({
        where: { id: imageId },
        data: {
          deletionPending: false,
          ...(wasPrimary ? { isPrimary: true } : {}),
        },
        select: productImageSelect,
      });
    });
  }

  completeDeletion(imageId: string): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      const pending = await tx.productImage.findUnique({
        where: { id: imageId },
        select: { productId: true },
      });
      if (!pending) return 0;
      if (!(await this.lockProduct(tx, pending.productId))) return 0;

      const result = await tx.productImage.deleteMany({
        where: { id: imageId, deletionPending: true },
      });
      if (result.count > 0) {
        const remainingImages = await tx.productImage.findMany({
          where: { productId: pending.productId, deletionPending: false },
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
          select: { id: true },
        });
        await this.updatePositions(
          tx,
          remainingImages.map((image) => image.id),
        );
      }
      return result.count;
    });
  }

  private async lockProduct(
    tx: Prisma.TransactionClient,
    productId: string,
  ): Promise<boolean> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM products WHERE id = ${productId} FOR UPDATE
    `;
    return rows.length > 0;
  }

  private async updatePositions(
    tx: Prisma.TransactionClient,
    imageIds: string[],
  ): Promise<void> {
    for (const [position, id] of imageIds.entries()) {
      await tx.productImage.update({
        where: { id },
        data: { position },
      });
    }
  }
}