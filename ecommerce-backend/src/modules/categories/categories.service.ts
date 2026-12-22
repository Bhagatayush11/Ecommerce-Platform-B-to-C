import { Prisma } from "../../../generated/prisma";
import {
  badRequest,
  conflict,
  notFoundError,
} from "../../common/errors/http-errors";
import {
  CATEGORY_ERROR_MESSAGES,
  CATEGORY_SUCCESS_MESSAGES,
  CACHE_TTL,
  CACHE_KEYS,
} from "../../common/constants";
import { logger } from "../../config/logger";
import {
  getCacheJson,
  invalidateCacheKeys,
  invalidateCachePattern,
  setCacheJson,
} from "../../common/utils/cache";
import {
  CategoryListDTO,
  CategoryResponseDTO,
  toCategoryResponseDTO,
} from "./categories.dto";
import { CategoryRepository, CategoryRecord } from "./categories.repository";
import {
  CreateCategoryInput,
  ListCategoriesInput,
  UpdateCategoryInput,
} from "./categories.validation";

function slugifyCategoryName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function categoryListCacheHash(filters: ListCategoriesInput): string {
  return Buffer.from(JSON.stringify(filters)).toString("base64url");
}

export class CategoryService {
  constructor(private readonly categories: CategoryRepository) {}

  async create(
    data: CreateCategoryInput,
    adminUserId?: string,
  ): Promise<CategoryResponseDTO> {
    const slug = data.slug ?? slugifyCategoryName(data.name);
    if (!slug) throw badRequest(CATEGORY_ERROR_MESSAGES.DUPLICATE_SLUG);
    if (await this.categories.checkSlugExists(slug)) {
      throw conflict(CATEGORY_ERROR_MESSAGES.DUPLICATE_SLUG);
    }
    if (await this.categories.checkNameExists(data.name)) {
      throw conflict(CATEGORY_ERROR_MESSAGES.DUPLICATE_NAME);
    }
    await this.validateParent(data.parentId);

    try {
      const category = await this.categories.create({ ...data, slug });
      await this.invalidateMutationCaches(category);
      logger.info(
        { event: "category.created", categoryId: category.id, categoryName: category.name, adminUserId },
        "Admin created a category successfully",
      );
      return toCategoryResponseDTO(category);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw conflict(CATEGORY_ERROR_MESSAGES.DUPLICATE_SLUG);
      }
      throw error;
    }
  }

  async list(
    filters: ListCategoriesInput,
    includeInactive = false,
  ): Promise<CategoryListDTO> {
    if (!includeInactive) {
      const cacheKey = CACHE_KEYS.categories.list(
        categoryListCacheHash(filters),
      );
      const cached = await getCacheJson<CategoryListDTO>(cacheKey);
      if (cached) return cached;
    }

    const result = await this.categories.findMany(filters, includeInactive);
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const response: CategoryListDTO = {
      data: result.data.map(toCategoryResponseDTO),
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };

    if (!includeInactive) {
      await setCacheJson(
        CACHE_KEYS.categories.list(categoryListCacheHash(filters)),
        response,
        CACHE_TTL.CATEGORIES,
      );
    }
    logger.info(
      { event: "category.list.fetched", count: response.data.length },
      "Categories fetched successfully",
    );
    return response;
  }

  async getById(
    id: number,
    includeInactive = false,
  ): Promise<CategoryResponseDTO> {
    if (!includeInactive) {
      const key = CACHE_KEYS.categories.detail(id);
      const cached = await getCacheJson<CategoryResponseDTO>(key);
      if (cached) return cached;
    }

    const category = await this.categories.findById(id);
    if (!category || (!includeInactive && !category.isActive)) {
      throw notFoundError(CATEGORY_ERROR_MESSAGES.NOT_FOUND);
    }
    const response = toCategoryResponseDTO(category);
    if (!includeInactive) {
      await setCacheJson(
        CACHE_KEYS.categories.detail(id),
        response,
        CACHE_TTL.CATEGORIES,
      );
    }
    logger.info(
      { event: "category.details.fetched", categoryId: id },
      "Category details fetched successfully",
    );
    return response;
  }

  async getBySlug(
    slug: string,
    includeInactive = false,
  ): Promise<CategoryResponseDTO> {
    if (!includeInactive) {
      const key = CACHE_KEYS.categories.slug(slug);
      const cached = await getCacheJson<CategoryResponseDTO>(key);
      if (cached) return cached;
    }

    const category = await this.categories.findBySlug(slug);
    if (!category || (!includeInactive && !category.isActive)) {
      throw notFoundError(CATEGORY_ERROR_MESSAGES.NOT_FOUND);
    }
    const response = toCategoryResponseDTO(category);
    if (!includeInactive) {
      await setCacheJson(
        CACHE_KEYS.categories.slug(slug),
        response,
        CACHE_TTL.CATEGORIES,
      );
    }
    logger.info(
      { event: "category.details.fetched", categoryId: category.id, categorySlug: slug },
      "Category details fetched successfully",
    );
    return response;
  }

  async update(
    id: number,
    data: UpdateCategoryInput,
    adminUserId?: string,
  ): Promise<CategoryResponseDTO> {
    const existing = await this.categories.findById(id);
    if (!existing) throw notFoundError(CATEGORY_ERROR_MESSAGES.NOT_FOUND);

    if (data.name !== undefined && data.name !== existing.name) {
      if (await this.categories.checkNameExists(data.name, id)) {
        throw conflict(CATEGORY_ERROR_MESSAGES.DUPLICATE_NAME);
      }
    }
    if (data.slug !== undefined && data.slug !== existing.slug) {
      if (await this.categories.checkSlugExists(data.slug, id)) {
        throw conflict(CATEGORY_ERROR_MESSAGES.DUPLICATE_SLUG);
      }
    }
    if (data.parentId !== undefined) {
      await this.validateParent(data.parentId, id);
    }

    const category = await this.categories.update(id, data);
    await this.invalidateMutationCaches(category, existing.slug);
    if (
      data.name !== undefined ||
      data.slug !== undefined ||
      data.isActive !== undefined
    ) {
      await invalidateCachePattern("products:v2:*");
    }
    logger.info(
      { event: "category.updated", categoryId: id, categoryName: category.name, adminUserId },
      "Admin updated a category successfully",
    );
    if (!category.isActive) {
      logger.info(
        { event: "category.deactivated", categoryId: id, adminUserId },
        "Admin deactivated a category successfully",
      );
    }
    return toCategoryResponseDTO(category);
  }

  async delete(id: number, adminUserId?: string): Promise<void> {
    const existing = await this.categories.findById(id);
    if (!existing) throw notFoundError(CATEGORY_ERROR_MESSAGES.NOT_FOUND);
    if (await this.categories.checkChildCategories(id)) {
      throw badRequest(CATEGORY_ERROR_MESSAGES.HAS_SUBCATEGORIES);
    }
    if (await this.categories.checkProductsUsingCategory(id)) {
      throw badRequest(CATEGORY_ERROR_MESSAGES.HAS_PRODUCTS);
    }
    await this.categories.delete(id);
    await this.invalidateMutationCaches(existing);
    logger.info(
      { event: "category.deleted", categoryId: id, categoryName: existing.name, adminUserId },
      "Admin deleted a category successfully",
    );
  }

  private async validateParent(parentId: number | null | undefined, categoryId?: number) {
    if (parentId == null) return;
    if (categoryId !== undefined && parentId === categoryId) {
      throw badRequest(CATEGORY_ERROR_MESSAGES.SELF_PARENT);
    }
    let current = await this.categories.findById(parentId);
    if (!current) throw notFoundError(CATEGORY_ERROR_MESSAGES.NOT_FOUND);
    while (current) {
      if (categoryId !== undefined && current.id === categoryId) {
        throw badRequest(CATEGORY_ERROR_MESSAGES.CIRCULAR_PARENT);
      }
      if (current.parentId == null) break;
      current = await this.categories.findById(current.parentId);
    }
  }

  private async invalidateMutationCaches(
    category: CategoryRecord,
    oldSlug?: string,
  ): Promise<void> {
    await invalidateCacheKeys(
      CACHE_KEYS.categories.detail(category.id),
      CACHE_KEYS.categories.slug(category.slug),
      ...(oldSlug && oldSlug !== category.slug
        ? [CACHE_KEYS.categories.slug(oldSlug)]
        : []),
    );
    await invalidateCachePattern("categories:list:*");
    await invalidateCacheKeys(CACHE_KEYS.categories.tree);
    logger.info(
      { event: "category.cache.invalidated", categoryId: category.id },
      "Category cache invalidated successfully",
    );
  }
}