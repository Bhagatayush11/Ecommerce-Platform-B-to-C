import { Prisma } from "../../../generated/prisma";
import { AppError } from "../../common/errors/app-error";
import {
  badRequest,
  notFoundError,
} from "../../common/errors/http-errors";
import {
  CACHE_KEYS,
  CACHE_TTL,
  DATABASE_ERROR_MESSAGES,
  HTTP_STATUS,
  PRODUCT_IMAGE_ERROR_MESSAGES,
} from "../../common/constants";
import {
  getCacheJson,
  invalidateCacheKeys,
  invalidateCachePattern,
  setCacheJson,
} from "../../common/utils/cache";
import {
  CloudinaryNotConfiguredError,
  CloudinaryOperationError,
  deleteProductImage,
  isCloudinaryConfigured,
  uploadProductImage,
} from "../../config/cloudinary";
import { logger } from "../../config/logger";
import {
  ProductImageListDTO,
  ProductImageResponseDTO,
  toProductImageResponseDTO,
} from "./product-images.dto";
import {
  PendingProductImageDeletion,
  ProductImageLimitExceededError,
  ProductImageOwnershipError,
  ProductImageProductNotFoundError,
  ProductImageRepository,
  UploadedProductImage,
} from "./product-images.repository";
import {
  ProductImageRecord,
  ProductImageWithVisibilityRecord,
} from "./product-images.select";
import {
  detectProductImageMimeType,
  productImageUploadLimits,
  UpdateProductImageInput,
} from "./product-images.validation";

export interface ProductImageUploadFile {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

export class ProductImageService {
  constructor(private readonly images: ProductImageRepository) {}

  async upload(
    productId: string,
    files: ProductImageUploadFile[],
    altTexts?: (string | null)[],
    adminUserId?: string,
  ): Promise<ProductImageListDTO> {
    this.validateUploadFiles(files, altTexts);
    const product = await this.getProductContext(productId, true);

    if (!isCloudinaryConfigured()) {
      throw this.cloudinaryUnavailableError(
        PRODUCT_IMAGE_ERROR_MESSAGES.CLOUDINARY_NOT_CONFIGURED,
      );
    }

    const existingCount = await this.images.countByProductId(productId);
    if (
      existingCount + files.length >
      productImageUploadLimits.maxImagesPerProduct
    ) {
      throw badRequest(PRODUCT_IMAGE_ERROR_MESSAGES.IMAGE_LIMIT_REACHED);
    }

    const uploaded: UploadedProductImage[] = [];
    try {
      for (const [index, file] of files.entries()) {
        const asset = await uploadProductImage(file.buffer, productId);
        uploaded.push({
          ...asset,
          altText: altTexts?.[index] ?? null,
        });
      }
    } catch (error) {
      await this.cleanupUploadedAssets(uploaded, productId);
      this.logCloudinaryFailure("upload", productId, error);
      throw this.cloudinaryOperationError(
        error,
        PRODUCT_IMAGE_ERROR_MESSAGES.CLOUDINARY_UPLOAD_FAILED,
      );
    }

    let created: ProductImageRecord[];
    try {
      created = await this.images.createUploadedImages(
        productId,
        uploaded,
        productImageUploadLimits.maxImagesPerProduct,
      );
    } catch (error) {
      await this.cleanupUploadedAssets(uploaded, productId);
      if (error instanceof ProductImageLimitExceededError) {
        throw badRequest(PRODUCT_IMAGE_ERROR_MESSAGES.IMAGE_LIMIT_REACHED);
      }
      if (error instanceof ProductImageProductNotFoundError) {
        throw notFoundError(PRODUCT_IMAGE_ERROR_MESSAGES.PRODUCT_NOT_FOUND);
      }
      this.logDatabaseFailure("upload.persist", productId, error);
      throw this.mapDatabaseError(error);
    }

    await this.invalidateImageCaches(
      productId,
      product.slug,
      created.map((image) => image.id),
    );
    logger.info(
      {
        event: "product.images.uploaded",
        productId,
        imageCount: created.length,
        adminUserId,
      },
      "Admin uploaded product images successfully",
    );
    return { data: created.map(toProductImageResponseDTO) };
  }

  async listByProduct(
    productId: string,
    includeAllStatuses = false,
  ): Promise<ProductImageListDTO> {
    const product = await this.getProductContext(productId, includeAllStatuses);
    const cacheKey = CACHE_KEYS.productImages.list(productId);
    if (!includeAllStatuses) {
      const cached = await getCacheJson<ProductImageListDTO>(cacheKey);
      if (cached) return cached;
    }

    const images = await this.images.findManyByProductId(productId);
    const response = { data: images.map(toProductImageResponseDTO) };
    if (!includeAllStatuses) {
      await setCacheJson(cacheKey, response, CACHE_TTL.PRODUCTS);
    }
    logger.info(
      { event: "product.images.list.fetched", productId, count: images.length },
      "Product images fetched successfully",
    );
    return response;
  }

  async getById(
    imageId: string,
    includeAllStatuses = false,
  ): Promise<ProductImageResponseDTO> {
    const cacheKey = CACHE_KEYS.productImages.detail(imageId);
    if (!includeAllStatuses) {
      const cached =
        await getCacheJson<ProductImageResponseDTO>(cacheKey);
      if (cached) {
        await this.getProductContext(cached.productId, false);
        return cached;
      }
    }

    const image = await this.images.findByIdWithVisibility(imageId);
    if (!image) {
      throw notFoundError(PRODUCT_IMAGE_ERROR_MESSAGES.IMAGE_NOT_FOUND);
    }
    this.assertProductImageVisibility(image, includeAllStatuses);

    const response = toProductImageResponseDTO(image);
    if (!includeAllStatuses) {
      await setCacheJson(cacheKey, response, CACHE_TTL.PRODUCTS);
    }
    logger.info(
      { event: "product.image.fetched", productId: image.productId, imageId },
      "Product image fetched successfully",
    );
    return response;
  }

  async update(
    imageId: string,
    data: UpdateProductImageInput,
    adminUserId?: string,
  ): Promise<ProductImageResponseDTO> {
    const existing = await this.images.findById(imageId);
    if (!existing) {
      throw notFoundError(PRODUCT_IMAGE_ERROR_MESSAGES.IMAGE_NOT_FOUND);
    }
    const product = await this.getProductContext(existing.productId, true);
    let updated: ProductImageRecord | null;
    try {
      updated = await this.images.updateImage(imageId, data);
    } catch (error) {
      if (error instanceof ProductImageOwnershipError) {
        throw badRequest(PRODUCT_IMAGE_ERROR_MESSAGES.INVALID_IMAGE_OWNERSHIP);
      }
      throw error;
    }
    if (!updated) {
      throw notFoundError(PRODUCT_IMAGE_ERROR_MESSAGES.IMAGE_NOT_FOUND);
    }

    const affectedImageIds =
      data.position === undefined
        ? [imageId]
        : (await this.images.findManyByProductId(existing.productId)).map(
            (image) => image.id,
          );
    await this.invalidateImageCaches(
      existing.productId,
      product.slug,
      affectedImageIds,
    );
    logger.info(
      { event: "product.image.updated", productId: existing.productId, imageId, adminUserId },
      "Admin updated a product image successfully",
    );
    return toProductImageResponseDTO(updated);
  }

  async setPrimary(
    productId: string,
    imageId: string,
    adminUserId?: string,
  ): Promise<ProductImageResponseDTO> {
    const product = await this.getProductContext(productId, true);
    const image = await this.images.findById(imageId);
    if (!image) {
      throw notFoundError(PRODUCT_IMAGE_ERROR_MESSAGES.IMAGE_NOT_FOUND);
    }
    if (image.productId !== productId) {
      throw badRequest(PRODUCT_IMAGE_ERROR_MESSAGES.INVALID_IMAGE_OWNERSHIP);
    }

    const updated = await this.images.setPrimary(productId, imageId);
    if (!updated) {
      throw notFoundError(PRODUCT_IMAGE_ERROR_MESSAGES.IMAGE_NOT_FOUND);
    }
    const productImages = await this.images.findManyByProductId(productId);
    await this.invalidateImageCaches(
      productId,
      product.slug,
      productImages.map((item) => item.id),
    );
    logger.info(
      { event: "product.image.primary.updated", productId, imageId, adminUserId },
      "Admin set the primary product image successfully",
    );
    return toProductImageResponseDTO(updated);
  }

  async reorder(
    productId: string,
    imageIds: string[],
    adminUserId?: string,
  ): Promise<ProductImageListDTO> {
    const product = await this.getProductContext(productId, true);
    let reordered: ProductImageRecord[];
    try {
      reordered = await this.images.reorder(productId, imageIds);
    } catch (error) {
      if (error instanceof ProductImageOwnershipError) {
        throw badRequest(
          PRODUCT_IMAGE_ERROR_MESSAGES.INVALID_IMAGE_OWNERSHIP,
        );
      }
      if (error instanceof ProductImageProductNotFoundError) {
        throw notFoundError(PRODUCT_IMAGE_ERROR_MESSAGES.PRODUCT_NOT_FOUND);
      }
      throw error;
    }

    await this.invalidateImageCaches(
      productId,
      product.slug,
      imageIds,
    );
    logger.info(
      {
        event: "product.images.reordered",
        productId,
        imageCount: reordered.length,
        adminUserId,
      },
      "Admin reordered product images successfully",
    );
    return { data: reordered.map(toProductImageResponseDTO) };
  }

  async delete(imageId: string, adminUserId?: string): Promise<void> {
    const pending = await this.images.markDeletionPending(imageId);
    if (!pending) {
      throw notFoundError(PRODUCT_IMAGE_ERROR_MESSAGES.IMAGE_NOT_FOUND);
    }

    const product = await this.images.findProductContext(
      pending.image.productId,
    );
    if (!product) {
      throw notFoundError(PRODUCT_IMAGE_ERROR_MESSAGES.PRODUCT_NOT_FOUND);
    }
    const imagesAfterMark = await this.images.findManyByProductId(
      pending.image.productId,
    );
    await this.invalidateImageCaches(
      pending.image.productId,
      product.slug,
      [imageId, ...imagesAfterMark.map((image) => image.id)],
    );

    const otherReferences = await this.images.countOtherReferences(
      pending.image.publicId,
      imageId,
    );
    if (
      otherReferences === 0 &&
      !pending.image.publicId.startsWith("external:")
    ) {
      try {
        await deleteProductImage(pending.image.publicId);
      } catch (error) {
        if (!pending.wasAlreadyPending) {
          await this.restorePendingDeletion(pending, product.slug);
        }
        this.logCloudinaryFailure(
          "delete",
          pending.image.productId,
          error,
          imageId,
        );
        throw this.cloudinaryOperationError(
          error,
          PRODUCT_IMAGE_ERROR_MESSAGES.CLOUDINARY_DELETE_FAILED,
        );
      }
    }

    try {
      await this.images.completeDeletion(imageId);
    } catch (error) {
      this.logDatabaseFailure(
        "delete.finalize",
        pending.image.productId,
        error,
      );
      throw this.mapDatabaseError(error);
    }

    const imagesAfterDelete = await this.images.findManyByProductId(
      pending.image.productId,
    );
    await this.invalidateImageCaches(
      pending.image.productId,
      product.slug,
      [imageId, ...imagesAfterDelete.map((image) => image.id)],
    );
    logger.info(
      {
        event: "product.image.deleted",
        productId: pending.image.productId,
        imageId,
        adminUserId,
      },
      "Admin deleted a product image successfully",
    );
  }

  private validateUploadFiles(
    files: ProductImageUploadFile[],
    altTexts?: (string | null)[],
  ): void {
    if (
      files.length === 0 ||
      files.length > productImageUploadLimits.maxFilesPerRequest
    ) {
      throw badRequest(PRODUCT_IMAGE_ERROR_MESSAGES.INVALID_FILE_COUNT);
    }
    if (altTexts && altTexts.length !== files.length) {
      throw badRequest(PRODUCT_IMAGE_ERROR_MESSAGES.ALT_TEXT_COUNT_MISMATCH);
    }

    for (const file of files) {
      if (
        file.size > productImageUploadLimits.maxFileSizeBytes ||
        file.buffer.byteLength > productImageUploadLimits.maxFileSizeBytes
      ) {
        throw badRequest(PRODUCT_IMAGE_ERROR_MESSAGES.FILE_TOO_LARGE);
      }
      const detectedMimeType = detectProductImageMimeType(file.buffer);
      if (!detectedMimeType) {
        throw badRequest(PRODUCT_IMAGE_ERROR_MESSAGES.INVALID_FILE_CONTENT);
      }
      if (file.mimetype !== detectedMimeType) {
        throw badRequest(PRODUCT_IMAGE_ERROR_MESSAGES.INVALID_FILE_TYPE);
      }
    }
  }

  private async getProductContext(
    productId: string,
    includeAllStatuses: boolean,
  ) {
    const product = await this.images.findProductContext(productId);
    if (!product) {
      throw notFoundError(PRODUCT_IMAGE_ERROR_MESSAGES.PRODUCT_NOT_FOUND);
    }
    if (
      !includeAllStatuses &&
      (product.status !== "ACTIVE" || !product.category.isActive)
    ) {
      throw notFoundError(PRODUCT_IMAGE_ERROR_MESSAGES.PRODUCT_NOT_FOUND);
    }
    return product;
  }

  private assertProductImageVisibility(
    image: ProductImageWithVisibilityRecord,
    includeAllStatuses: boolean,
  ): void {
    if (
      !includeAllStatuses &&
      (image.product.status !== "ACTIVE" ||
        !image.product.category.isActive)
    ) {
      throw notFoundError(PRODUCT_IMAGE_ERROR_MESSAGES.IMAGE_NOT_FOUND);
    }
  }

  private async invalidateImageCaches(
    productId: string,
    productSlug: string,
    imageIds: string[],
  ): Promise<void> {
    await invalidateCacheKeys(
      CACHE_KEYS.productImages.list(productId),
      CACHE_KEYS.variants.productList(productId),
      CACHE_KEYS.products.detail(productId),
      CACHE_KEYS.products.slug(productSlug),
      ...imageIds.map((id) => CACHE_KEYS.productImages.detail(id)),
    );
    await invalidateCachePattern("products:v3:list:*");
    await invalidateCachePattern("products:v3:featured:*");
  }

  private async cleanupUploadedAssets(
    uploaded: UploadedProductImage[],
    productId: string,
  ): Promise<void> {
    for (const asset of uploaded) {
      try {
        await deleteProductImage(asset.publicId);
      } catch (error) {
        logger.error(
          {
            event: "product.images.upload.compensation.failed",
            productId,
            errorType: this.errorType(error),
          },
          "Failed to clean up an uploaded image after an operation failure",
        );
      }
    }
  }

  private async restorePendingDeletion(
    pending: PendingProductImageDeletion,
    productSlug: string,
  ): Promise<void> {
    try {
      const restored = await this.images.restoreDeletion(
        pending.image.id,
        pending.wasPrimary,
      );
      if (!restored) {
        throw new Error("Pending image could not be restored.");
      }
      await this.invalidateImageCaches(
        pending.image.productId,
        productSlug,
        [
          pending.image.id,
          ...(await this.images
            .findManyByProductId(pending.image.productId))
            .map((image) => image.id),
        ],
      );
    } catch (error) {
      logger.error(
        {
          event: "product.image.delete.restore.failed",
          productId: pending.image.productId,
          imageId: pending.image.id,
          errorType: this.errorType(error),
        },
        "Failed to restore product image metadata after Cloudinary deletion failed",
      );
    }
  }

  private cloudinaryUnavailableError(message: string): AppError {
    return new AppError(HTTP_STATUS.SERVICE_UNAVAILABLE, message);
  }

  private cloudinaryOperationError(
    error: unknown,
    message: string,
  ): AppError {
    if (error instanceof CloudinaryNotConfiguredError) {
      return this.cloudinaryUnavailableError(
        PRODUCT_IMAGE_ERROR_MESSAGES.CLOUDINARY_NOT_CONFIGURED,
      );
    }
    return this.cloudinaryUnavailableError(message);
  }

  private logCloudinaryFailure(
    operation: "upload" | "delete",
    productId: string,
    error: unknown,
    imageId?: string,
  ): void {
    logger.error(
      {
        event: `product.image.${operation}.failed`,
        productId,
        ...(imageId ? { imageId } : {}),
        errorType: this.errorType(error),
      },
      `Cloudinary image ${operation} failed`,
    );
  }

  private logDatabaseFailure(
    operation: string,
    productId: string,
    error: unknown,
  ): void {
    logger.error(
      {
        event: `product.image.${operation}.failed`,
        productId,
        errorType: this.errorType(error),
      },
      "Product image database operation failed",
    );
  }

  private mapDatabaseError(error: unknown): AppError {
    if (error instanceof ProductImageProductNotFoundError) {
      return notFoundError(PRODUCT_IMAGE_ERROR_MESSAGES.PRODUCT_NOT_FOUND);
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return badRequest(PRODUCT_IMAGE_ERROR_MESSAGES.OPERATION_FAILED);
      }
      if (error.code === "P2003") {
        return notFoundError(PRODUCT_IMAGE_ERROR_MESSAGES.PRODUCT_NOT_FOUND);
      }
      if (error.code === "P2025") {
        return notFoundError(PRODUCT_IMAGE_ERROR_MESSAGES.IMAGE_NOT_FOUND);
      }
    }
    return new AppError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      DATABASE_ERROR_MESSAGES.OPERATION_FAILED,
    );
  }

  private errorType(error: unknown): string {
    if (error instanceof CloudinaryOperationError) {
      return error.name;
    }
    return error instanceof Error ? error.name : "UnknownError";
  }
}