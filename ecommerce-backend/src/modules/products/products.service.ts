import { Prisma } from "../../../generated/prisma";
import {
  badRequest,
  conflict,
  notFoundError,
} from "../../common/errors/http-errors";
import {
  CACHE_KEYS,
  CACHE_TTL,
  PRODUCT_ERROR_MESSAGES,
} from "../../common/constants";
import {
  getCacheJson,
  invalidateCacheKeys,
  invalidateCachePattern,
  setCacheJson,
} from "../../common/utils/cache";
import { slugify } from "../../common/utils/slug";
import { logger } from "../../config/logger";
import {
  ProductListDTO,
  ProductResponseDTO,
  toProductCategoryDTO,
  toProductListItemDTO,
  toProductResponseDTO,
} from "./products.dto";
import { ProductRepository } from "./products.repository";
import { ProductRecord } from "./products.select";
import {
  CreateProductInput,
  FeaturedProductsInput,
  ListProductsInput,
  UpdateProductInput,
} from "./products.validation";

function listCacheHash(filters: object): string {
  return Buffer.from(JSON.stringify(filters)).toString("base64url");
}

function moneyInCents(value: string): bigint {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

export class ProductService {
  constructor(private readonly products: ProductRepository) {}

  async create(
    data: CreateProductInput,
    adminUserId?: string,
  ): Promise<ProductResponseDTO> {
    const slug = data.slug ?? slugify(data.name);
    if (!slug) {
      throw badRequest(PRODUCT_ERROR_MESSAGES.DUPLICATE_SLUG);
    }

    const categorySnapshot = await this.validateCategory(data.categoryId);
    if (await this.products.checkSkuExists(data.sku)) {
      throw conflict(PRODUCT_ERROR_MESSAGES.DUPLICATE_SKU);
    }
    if (await this.products.checkSlugExists(slug)) {
      throw conflict(PRODUCT_ERROR_MESSAGES.DUPLICATE_SLUG);
    }

    try {
      const product = await this.products.create(
        { ...data, slug },
        categorySnapshot,
      );
      await this.invalidateMutationCaches(product);
      logger.info(
        {
          event: "product.created",
          productId: product.id,
          productSku: product.sku,
          adminUserId,
        },
        "Admin created a product successfully",
      );
      return toProductResponseDTO(product);
    } catch (error) {
      throw this.mapPrismaMutationError(error);
    }
  }

  async list(
    filters: ListProductsInput,
    includeAllStatuses = false,
  ): Promise<ProductListDTO> {
    if (!includeAllStatuses) {
      const cacheKey = CACHE_KEYS.products.list(listCacheHash(filters));
      const cached = await getCacheJson<ProductListDTO>(cacheKey);
      if (cached) return cached;
    }

    const result = await this.products.findMany(filters, includeAllStatuses);
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const response: ProductListDTO = {
      data: result.data.map(toProductListItemDTO),
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };

    if (!includeAllStatuses) {
      await setCacheJson(
        CACHE_KEYS.products.list(listCacheHash(filters)),
        response,
        CACHE_TTL.PRODUCTS,
      );
    }
    logger.info(
      { event: "product.list.fetched", count: response.data.length },
      "Products fetched successfully",
    );
    return response;
  }

  async getFeatured(
    filters: FeaturedProductsInput,
  ): Promise<ProductListDTO> {
    const cacheKey = CACHE_KEYS.products.featured(listCacheHash(filters));
    const cached = await getCacheJson<ProductListDTO>(cacheKey);
    if (cached) return cached;

    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const result = await this.products.findFeatured(page, limit);
    const response: ProductListDTO = {
      data: result.data.map(toProductListItemDTO),
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };
    await setCacheJson(
      cacheKey,
      response,
      CACHE_TTL.PRODUCTS,
    );
    logger.info(
      { event: "product.featured.fetched", count: response.data.length },
      "Featured products fetched successfully",
    );
    return response;
  }

  async getById(
    id: string,
    includeAllStatuses = false,
  ): Promise<ProductResponseDTO> {
    if (!includeAllStatuses) {
      const key = CACHE_KEYS.products.detail(id);
      const cached = await getCacheJson<ProductResponseDTO>(key);
      if (cached) return cached;
    }

    const product = await this.products.findById(id);
    if (
      !product ||
      (!includeAllStatuses &&
        (product.status !== "ACTIVE" ||
          !toProductCategoryDTO(product.categorySnapshot).isActive))
    ) {
      throw notFoundError(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    }
    const response = toProductResponseDTO(product);
    if (!includeAllStatuses) {
      await setCacheJson(
        CACHE_KEYS.products.detail(id),
        response,
        CACHE_TTL.PRODUCTS,
      );
    }
    logger.info(
      { event: "product.details.fetched", productId: id },
      "Product details fetched successfully",
    );
    return response;
  }

  async getBySlug(
    slug: string,
    includeAllStatuses = false,
  ): Promise<ProductResponseDTO> {
    if (!includeAllStatuses) {
      const key = CACHE_KEYS.products.slug(slug);
      const cached = await getCacheJson<ProductResponseDTO>(key);
      if (cached) return cached;
    }

    const product = await this.products.findBySlug(slug);
    if (
      !product ||
      (!includeAllStatuses &&
        (product.status !== "ACTIVE" ||
          !toProductCategoryDTO(product.categorySnapshot).isActive))
    ) {
      throw notFoundError(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    }
    const response = toProductResponseDTO(product);
    if (!includeAllStatuses) {
      await setCacheJson(
        CACHE_KEYS.products.slug(slug),
        response,
        CACHE_TTL.PRODUCTS,
      );
    }
    logger.info(
      {
        event: "product.details.fetched",
        productId: product.id,
        productSlug: slug,
      },
      "Product details fetched successfully",
    );
    return response;
  }

  async update(
    id: string,
    data: UpdateProductInput,
    adminUserId?: string,
  ): Promise<ProductResponseDTO> {
    const existing = await this.products.findById(id);
    if (!existing) {
      throw notFoundError(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    }

    const categorySnapshot =
      data.categoryId !== undefined
        ? await this.validateCategory(data.categoryId)
        : undefined;
    if (data.sku !== undefined && data.sku !== existing.sku) {
      if (await this.products.checkSkuExists(data.sku, id)) {
        throw conflict(PRODUCT_ERROR_MESSAGES.DUPLICATE_SKU);
      }
    }
    if (data.slug !== undefined && data.slug !== existing.slug) {
      if (await this.products.checkSlugExists(data.slug, id)) {
        throw conflict(PRODUCT_ERROR_MESSAGES.DUPLICATE_SLUG);
      }
    }

    this.validateUpdatePrices(existing, data);

    try {
      const product = await this.products.update(
        id,
        data,
        categorySnapshot,
      );
      await this.invalidateMutationCaches(product, existing.slug);
      logger.info(
        {
          event: "product.updated",
          productId: id,
          productSku: product.sku,
          adminUserId,
        },
        "Admin updated a product successfully",
      );
      if (product.status === "ARCHIVED") {
        logger.info(
          { event: "product.archived", productId: id, adminUserId },
          "Admin archived a product successfully",
        );
      }
      return toProductResponseDTO(product);
    } catch (error) {
      throw this.mapPrismaMutationError(error);
    }
  }

  async delete(
    id: string,
    adminUserId?: string,
  ): Promise<void> {
    const existing = await this.products.findById(id);
    if (!existing) {
      throw notFoundError(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    }
    if (await this.products.checkReferencedByOtherEntities(id)) {
      throw badRequest(
        PRODUCT_ERROR_MESSAGES.REFERENCED_BY_OTHER_ENTITIES,
      );
    }

    try {
      const product = await this.products.archive(id);
      await this.invalidateMutationCaches(product, existing.slug);
      logger.info(
        {
          event: "product.archived",
          productId: id,
          productSku: existing.sku,
          adminUserId,
        },
        "Admin archived a product successfully",
      );
    } catch (error) {
      throw this.mapPrismaMutationError(error);
    }
  }

  private async validateCategory(
    categoryId: number,
  ): Promise<{ name: string; slug: string; isActive: boolean }> {
    const category = await this.products.findCategoryById(categoryId);
    if (!category) {
      throw notFoundError(PRODUCT_ERROR_MESSAGES.INVALID_CATEGORY);
    }
    if (!category.isActive) {
      throw badRequest(PRODUCT_ERROR_MESSAGES.INACTIVE_CATEGORY);
    }
    return {
      name: category.name,
      slug: category.slug,
      isActive: category.isActive,
    };
  }

  private validateUpdatePrices(
    existing: ProductRecord,
    data: UpdateProductInput,
  ): void {
    const effectivePrice =
      data.price !== undefined ? data.price : existing.price.toFixed(2);
    if (data.compareAtPrice !== undefined) {
      if (
        data.compareAtPrice !== null &&
        moneyInCents(data.compareAtPrice) < moneyInCents(effectivePrice)
      ) {
        throw badRequest(PRODUCT_ERROR_MESSAGES.INVALID_PRICE);
      }
    } else if (
      existing.compareAtPrice &&
      moneyInCents(existing.compareAtPrice.toFixed(2)) <
        moneyInCents(effectivePrice)
    ) {
      throw badRequest(PRODUCT_ERROR_MESSAGES.INVALID_PRICE);
    }
  }

  private async invalidateMutationCaches(
    product: ProductRecord,
    oldSlug?: string,
  ): Promise<void> {
    await invalidateCacheKeys(
      CACHE_KEYS.products.detail(product.id),
      CACHE_KEYS.products.slug(product.slug),
      ...(oldSlug && oldSlug !== product.slug
        ? [CACHE_KEYS.products.slug(oldSlug)]
        : []),
    );
    await invalidateCachePattern("products:v2:list:*");
    await invalidateCachePattern("products:v2:featured:*");
    logger.info(
      { event: "product.cache.invalidated", productId: product.id },
      "Product cache invalidated successfully",
    );
  }

  private mapPrismaMutationError(error: unknown): unknown {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return conflict(PRODUCT_ERROR_MESSAGES.DUPLICATE_SKU);
      }
      if (error.code === "P2003") {
        return badRequest(PRODUCT_ERROR_MESSAGES.INVALID_CATEGORY);
      }
      if (error.code === "P2025") {
        return notFoundError(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
      }
    }
    return error;
  }
}