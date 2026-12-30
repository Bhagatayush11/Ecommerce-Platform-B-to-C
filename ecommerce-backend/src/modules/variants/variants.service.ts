import { Prisma } from "../../../generated/prisma";
import {
  APP_CONSTANTS,
  CACHE_KEYS,
  CACHE_TTL,
  PRODUCT_VARIANT_ERROR_MESSAGES,
} from "../../common/constants";
import {
  badRequest,
  conflict,
  notFoundError,
} from "../../common/errors/http-errors";
import {
  getCacheJson,
  invalidateCacheKeys,
  invalidateCachePattern,
  setCacheJson,
} from "../../common/utils/cache";
import { slugify } from "../../common/utils/slug";
import { logger } from "../../config/logger";
import {
  buildCombinationKey,
  buildCustomerAttributeOptions,
  toAttributeValueDTO,
  toProductAttributeDTO,
  toProductVariantDTO,
  type AttributeValueDTO,
  type GeneratedCombinationDTO,
  type ProductAttributeDTO,
  type ProductVariantDTO,
  type ProductVariantsPayloadDTO,
  type VariantAttributeSnapshotDTO,
} from "./variants.dto";
import { VariantRepository } from "./variants.repository";
import type {
  CreateAttributeInput,
  CreateAttributeValueInput,
  CreateVariantsInput,
  GenerateCombinationsInput,
  ListAttributesQueryInput,
  UpdateAttributeInput,
  UpdateAttributeValueInput,
  UpdateVariantInput,
  UpdateVariantStatusInput,
} from "./variants.validation";

function moneyInCents(value: string): bigint {
  const [whole = "0", fraction = ""] = value.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0").slice(0, 2));
}

function skuSegment(value: string): string {
  const cleaned = value
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned.slice(0, 8) || "VAR";
}

function cartesianProduct<T>(groups: T[][]): T[][] {
  return groups.reduce<T[][]>(
    (acc, group) => acc.flatMap((combo) => group.map((item) => [...combo, item])),
    [[]],
  );
}

export class VariantService {
  constructor(private readonly repository: VariantRepository) {}

  async createAttribute(
    input: CreateAttributeInput,
    adminId?: string,
  ): Promise<ProductAttributeDTO> {
    const slug = input.slug ?? slugify(input.name);
    if (!slug) {
      throw badRequest(PRODUCT_VARIANT_ERROR_MESSAGES.DUPLICATE_ATTRIBUTE_SLUG);
    }

    const existing = await this.repository.findAttributeBySlug(slug);
    if (existing) {
      throw conflict(PRODUCT_VARIANT_ERROR_MESSAGES.DUPLICATE_ATTRIBUTE_SLUG);
    }

    const attribute = await this.repository.createAttribute({
      name: input.name,
      slug,
      status: input.status ?? "ACTIVE",
    });

    await this.invalidateAttributeCaches();
    logger.info(
      { event: "variant.attribute.created", attributeId: attribute.id, adminId },
      "Product attribute created",
    );
    return toProductAttributeDTO(attribute);
  }

  async listAttributes(
    filters: ListAttributesQueryInput,
  ): Promise<ProductAttributeDTO[]> {
    const attributes = await this.repository.findAttributes(filters);
    return attributes.map(toProductAttributeDTO);
  }

  async getAttributeById(id: string): Promise<ProductAttributeDTO> {
    const attribute = await this.repository.findAttributeById(id);
    if (!attribute) {
      throw notFoundError(PRODUCT_VARIANT_ERROR_MESSAGES.ATTRIBUTE_NOT_FOUND);
    }
    return toProductAttributeDTO(attribute);
  }

  async updateAttribute(
    id: string,
    input: UpdateAttributeInput,
    adminId?: string,
  ): Promise<ProductAttributeDTO> {
    const existing = await this.repository.findAttributeById(id);
    if (!existing) {
      throw notFoundError(PRODUCT_VARIANT_ERROR_MESSAGES.ATTRIBUTE_NOT_FOUND);
    }

    const nextSlug =
      input.slug ?? (input.name ? slugify(input.name) : undefined);
    if (nextSlug) {
      const duplicate = await this.repository.findAttributeBySlug(nextSlug, id);
      if (duplicate) {
        throw conflict(PRODUCT_VARIANT_ERROR_MESSAGES.DUPLICATE_ATTRIBUTE_SLUG);
      }
    }

    const updated = await this.repository.updateAttribute(id, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    });

    await this.invalidateAttributeCaches();
    logger.info(
      { event: "variant.attribute.updated", attributeId: id, adminId },
      "Product attribute updated",
    );
    return toProductAttributeDTO(updated);
  }

  async deleteAttribute(
    id: string,
    adminId?: string,
  ): Promise<{ deactivated: boolean }> {
    const existing = await this.repository.findAttributeById(id);
    if (!existing) {
      throw notFoundError(PRODUCT_VARIANT_ERROR_MESSAGES.ATTRIBUTE_NOT_FOUND);
    }

    const usageCount = await this.repository.countAttributeUsage(id);
    if (usageCount > 0) {
      await this.repository.updateAttribute(id, { status: "INACTIVE" });
      await this.invalidateAttributeCaches();
      logger.info(
        { event: "variant.attribute.deactivated", attributeId: id, adminId },
        "Product attribute deactivated because it is in use",
      );
      return { deactivated: true };
    }

    await this.repository.deleteAttribute(id);
    await this.invalidateAttributeCaches();
    logger.info(
      { event: "variant.attribute.deleted", attributeId: id, adminId },
      "Product attribute deleted",
    );
    return { deactivated: false };
  }

  async addAttributeValue(
    attributeId: string,
    input: CreateAttributeValueInput,
    adminId?: string,
  ): Promise<AttributeValueDTO> {
    const attribute = await this.repository.findAttributeById(attributeId);
    if (!attribute) {
      throw notFoundError(PRODUCT_VARIANT_ERROR_MESSAGES.ATTRIBUTE_NOT_FOUND);
    }

    const slug = input.slug ?? slugify(input.value);
    if (!slug) {
      throw badRequest(PRODUCT_VARIANT_ERROR_MESSAGES.DUPLICATE_ATTRIBUTE_VALUE);
    }

    const duplicate = await this.repository.findAttributeValueBySlug(
      attributeId,
      slug,
    );
    if (duplicate) {
      throw conflict(PRODUCT_VARIANT_ERROR_MESSAGES.DUPLICATE_ATTRIBUTE_VALUE);
    }

    const created = await this.repository.createAttributeValue({
      attributeId,
      value: input.value,
      slug,
      colorHex: input.colorHex ?? null,
    });

    await this.invalidateAttributeCaches();
    logger.info(
      {
        event: "variant.attribute_value.created",
        attributeId,
        valueId: created.id,
        adminId,
      },
      "Product attribute value created",
    );
    return toAttributeValueDTO(created);
  }

  async updateAttributeValue(
    attributeId: string,
    valueId: string,
    input: UpdateAttributeValueInput,
    adminId?: string,
  ): Promise<AttributeValueDTO> {
    const existing = await this.repository.findAttributeValueById(
      valueId,
      attributeId,
    );
    if (!existing) {
      throw notFoundError(
        PRODUCT_VARIANT_ERROR_MESSAGES.ATTRIBUTE_VALUE_NOT_FOUND,
      );
    }

    const nextSlug =
      input.slug ?? (input.value ? slugify(input.value) : undefined);
    if (nextSlug) {
      const duplicate = await this.repository.findAttributeValueBySlug(
        attributeId,
        nextSlug,
        valueId,
      );
      if (duplicate) {
        throw conflict(PRODUCT_VARIANT_ERROR_MESSAGES.DUPLICATE_ATTRIBUTE_VALUE);
      }
    }

    const updated = await this.repository.updateAttributeValue(valueId, {
      ...(input.value !== undefined ? { value: input.value } : {}),
      ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
      ...(input.colorHex !== undefined ? { colorHex: input.colorHex } : {}),
    });

    await this.invalidateAttributeCaches();
    logger.info(
      {
        event: "variant.attribute_value.updated",
        attributeId,
        valueId,
        adminId,
      },
      "Product attribute value updated",
    );
    return toAttributeValueDTO(updated);
  }

  async deleteAttributeValue(
    attributeId: string,
    valueId: string,
    adminId?: string,
  ): Promise<void> {
    const existing = await this.repository.findAttributeValueById(
      valueId,
      attributeId,
    );
    if (!existing) {
      throw notFoundError(
        PRODUCT_VARIANT_ERROR_MESSAGES.ATTRIBUTE_VALUE_NOT_FOUND,
      );
    }

    const usageCount = await this.repository.countAttributeValueUsage(valueId);
    if (usageCount > 0) {
      throw conflict(PRODUCT_VARIANT_ERROR_MESSAGES.ATTRIBUTE_VALUE_IN_USE);
    }

    await this.repository.deleteAttributeValue(valueId);
    await this.invalidateAttributeCaches();
    logger.info(
      {
        event: "variant.attribute_value.deleted",
        attributeId,
        valueId,
        adminId,
      },
      "Product attribute value deleted",
    );
  }

  async generateCombinations(
    productId: string,
    input: GenerateCombinationsInput,
  ): Promise<GeneratedCombinationDTO[]> {
    const product = await this.repository.findProductById(productId);
    if (!product) {
      throw notFoundError(PRODUCT_VARIANT_ERROR_MESSAGES.PRODUCT_NOT_FOUND);
    }

    const seenAttributeIds = new Set<string>();
    const allValueIds: string[] = [];
    for (const group of input.attributes) {
      if (seenAttributeIds.has(group.attributeId)) {
        throw badRequest(
          PRODUCT_VARIANT_ERROR_MESSAGES.INVALID_ATTRIBUTE_SELECTION,
        );
      }
      seenAttributeIds.add(group.attributeId);
      allValueIds.push(...new Set(group.valueIds));
    }

    const valueRecords =
      await this.repository.findAttributeValuesByIds(allValueIds);
    const valueMap = new Map(valueRecords.map((v) => [v.id, v]));

    const grouped: VariantAttributeSnapshotDTO[][] = [];
    let expectedTotal = 1;

    for (const group of input.attributes) {
      const uniqueIds = [...new Set(group.valueIds)];
      expectedTotal *= uniqueIds.length;
      if (expectedTotal > APP_CONSTANTS.VARIANT_MAX_COMBINATIONS) {
        throw badRequest(PRODUCT_VARIANT_ERROR_MESSAGES.TOO_MANY_COMBINATIONS);
      }

      const items: VariantAttributeSnapshotDTO[] = [];
      for (const valueId of uniqueIds) {
        const record = valueMap.get(valueId);
        if (!record || record.attributeId !== group.attributeId) {
          throw badRequest(
            PRODUCT_VARIANT_ERROR_MESSAGES.INVALID_ATTRIBUTE_SELECTION,
          );
        }
        if (record.attribute.status !== "ACTIVE") {
          throw badRequest(PRODUCT_VARIANT_ERROR_MESSAGES.ATTRIBUTE_INACTIVE);
        }
        items.push({
          attributeId: record.attribute.id,
          attributeName: record.attribute.name,
          attributeSlug: record.attribute.slug,
          valueId: record.id,
          value: record.value,
          valueSlug: record.slug,
          colorHex: record.colorHex,
        });
      }
      grouped.push(items);
    }

    const combinations = cartesianProduct(grouped);
    const baseSku = product.sku.toUpperCase();

    return combinations.map((attrs) => {
      const attributeValueIds = attrs.map((a) => a.valueId);
      const combinationKey = buildCombinationKey(attributeValueIds);
      const label = attrs.map((a) => a.value).join(" / ");
      const suggestedSku = `${baseSku}-${attrs.map((a) => skuSegment(a.value)).join("-")}`.slice(
        0,
        APP_CONSTANTS.PRODUCT_SKU_MAX_LENGTH,
      );

      return {
        combinationKey,
        label,
        suggestedSku,
        attributeValueIds,
        attributes: attrs,
      };
    });
  }

  async createVariants(
    productId: string,
    input: CreateVariantsInput,
    adminId?: string,
  ): Promise<ProductVariantDTO[]> {
    const product = await this.repository.findProductById(productId);
    if (!product) {
      throw notFoundError(PRODUCT_VARIANT_ERROR_MESSAGES.PRODUCT_NOT_FOUND);
    }

    const allValueIds = [
      ...new Set(input.variants.flatMap((v) => v.attributeValueIds)),
    ];
    const valueRecords =
      await this.repository.findAttributeValuesByIds(allValueIds);
    const valueMap = new Map(valueRecords.map((v) => [v.id, v]));

    const batchSkus = new Set<string>();
    const batchKeys = new Set<string>();
    const repoItems = input.variants.map((variant) => {
      if (variant.compareAtPrice !== null && variant.compareAtPrice !== undefined) {
        if (moneyInCents(variant.compareAtPrice) < moneyInCents(variant.price)) {
          throw badRequest(
            PRODUCT_VARIANT_ERROR_MESSAGES.COMPARE_AT_PRICE_INVALID,
          );
        }
      }

      if (batchSkus.has(variant.sku)) {
        throw conflict(PRODUCT_VARIANT_ERROR_MESSAGES.DUPLICATE_SKU);
      }
      batchSkus.add(variant.sku);

      const seenAttributes = new Set<string>();
      const attributes: Array<{
        attributeId: string;
        attributeValueId: string;
      }> = [];

      for (const valueId of variant.attributeValueIds) {
        const record = valueMap.get(valueId);
        if (!record) {
          throw badRequest(
            PRODUCT_VARIANT_ERROR_MESSAGES.INVALID_ATTRIBUTE_SELECTION,
          );
        }
        if (record.attribute.status !== "ACTIVE") {
          throw badRequest(PRODUCT_VARIANT_ERROR_MESSAGES.ATTRIBUTE_INACTIVE);
        }
        if (seenAttributes.has(record.attributeId)) {
          throw badRequest(
            PRODUCT_VARIANT_ERROR_MESSAGES.INVALID_ATTRIBUTE_SELECTION,
          );
        }
        seenAttributes.add(record.attributeId);
        attributes.push({
          attributeId: record.attributeId,
          attributeValueId: record.id,
        });
      }

      const combinationKey = buildCombinationKey(variant.attributeValueIds);
      if (batchKeys.has(combinationKey)) {
        throw conflict(PRODUCT_VARIANT_ERROR_MESSAGES.DUPLICATE_COMBINATION);
      }
      batchKeys.add(combinationKey);

      return {
        sku: variant.sku,
        price: variant.price,
        compareAtPrice: variant.compareAtPrice ?? null,
        combinationKey,
        status: variant.status ?? ("ACTIVE" as const),
        isDefault: variant.isDefault ?? false,
        attributes,
        initialStock: variant.initialStock,
        lowStockThreshold: variant.lowStockThreshold,
      };
    });

    const existingSkus = await this.repository.findExistingSkus([...batchSkus]);
    if (existingSkus.length > 0) {
      throw conflict(
        `${PRODUCT_VARIANT_ERROR_MESSAGES.DUPLICATE_SKU} (${existingSkus.join(", ")})`,
      );
    }

    const existingKeys = await this.repository.findExistingCombinationKeys(
      productId,
      [...batchKeys],
    );
    if (existingKeys.length > 0) {
      throw conflict(PRODUCT_VARIANT_ERROR_MESSAGES.DUPLICATE_COMBINATION);
    }

    try {
      const created = await this.repository.createVariants(
        productId,
        repoItems,
        adminId,
      );
      await this.invalidateProductVariantCaches(productId, product.slug);
      logger.info(
        {
          event: "product.variants.created",
          productId,
          count: created.length,
          adminId,
        },
        "Product variants created",
      );
      return created.map(toProductVariantDTO);
    } catch (error) {
      throw this.mapMutationError(error);
    }
  }

  async getProductVariants(
    productId: string,
    includeInactive = false,
  ): Promise<ProductVariantsPayloadDTO> {
    const product = await this.repository.findProductById(productId);
    if (!product) {
      throw notFoundError(PRODUCT_VARIANT_ERROR_MESSAGES.PRODUCT_NOT_FOUND);
    }

    if (!includeInactive) {
      if (product.status !== "ACTIVE" || !product.category.isActive) {
        throw notFoundError(PRODUCT_VARIANT_ERROR_MESSAGES.PRODUCT_NOT_FOUND);
      }

      const cacheKey = CACHE_KEYS.variants.productList(productId);
      const cached = await getCacheJson<ProductVariantsPayloadDTO>(cacheKey);
      if (cached) {
        return cached;
      }

      const records = await this.repository.findVariantsByProductId(
        productId,
        true,
      );
      const variants = records.map(toProductVariantDTO);
      const payload: ProductVariantsPayloadDTO = {
        productId,
        hasVariants: product.hasVariants || variants.length > 0,
        attributes: buildCustomerAttributeOptions(variants),
        variants,
      };
      await setCacheJson(cacheKey, payload, CACHE_TTL.PRODUCTS);
      return payload;
    }

    const records = await this.repository.findVariantsByProductId(
      productId,
      false,
    );
    const variants = records.map(toProductVariantDTO);
    return {
      productId,
      hasVariants: product.hasVariants || variants.length > 0,
      attributes: buildCustomerAttributeOptions(variants),
      variants,
    };
  }

  async updateVariant(
    variantId: string,
    input: UpdateVariantInput,
    adminId?: string,
  ): Promise<ProductVariantDTO> {
    const existing = await this.repository.findVariantById(variantId);
    if (!existing) {
      throw notFoundError(PRODUCT_VARIANT_ERROR_MESSAGES.VARIANT_NOT_FOUND);
    }

    const nextPrice = input.price ?? existing.price.toFixed(2);
    const nextCompareAt =
      input.compareAtPrice !== undefined
        ? input.compareAtPrice
        : existing.compareAtPrice?.toFixed(2) ?? null;

    if (nextCompareAt !== null && moneyInCents(nextCompareAt) < moneyInCents(nextPrice)) {
      throw badRequest(PRODUCT_VARIANT_ERROR_MESSAGES.COMPARE_AT_PRICE_INVALID);
    }

    if (input.sku && input.sku !== existing.sku) {
      if (await this.repository.skuExists(input.sku, variantId)) {
        throw conflict(PRODUCT_VARIANT_ERROR_MESSAGES.DUPLICATE_SKU);
      }
    }

    let nextCombinationKey: string | undefined;
    let nextAttributes:
      | Array<{ attributeId: string; attributeValueId: string }>
      | undefined;

    if (input.attributeValueIds) {
      const referenced =
        await this.repository.isVariantReferencedByOrders(variantId);
      if (referenced) {
        throw conflict(
          PRODUCT_VARIANT_ERROR_MESSAGES.CANNOT_CHANGE_REFERENCED_ATTRIBUTES,
        );
      }

      const valueRecords = await this.repository.findAttributeValuesByIds(
        input.attributeValueIds,
      );
      const valueMap = new Map(valueRecords.map((v) => [v.id, v]));
      const seenAttributes = new Set<string>();
      nextAttributes = [];

      for (const valueId of input.attributeValueIds) {
        const record = valueMap.get(valueId);
        if (!record) {
          throw badRequest(
            PRODUCT_VARIANT_ERROR_MESSAGES.INVALID_ATTRIBUTE_SELECTION,
          );
        }
        if (seenAttributes.has(record.attributeId)) {
          throw badRequest(
            PRODUCT_VARIANT_ERROR_MESSAGES.INVALID_ATTRIBUTE_SELECTION,
          );
        }
        seenAttributes.add(record.attributeId);
        nextAttributes.push({
          attributeId: record.attributeId,
          attributeValueId: record.id,
        });
      }

      nextCombinationKey = buildCombinationKey(input.attributeValueIds);
      const existingKeys = await this.repository.findExistingCombinationKeys(
        existing.productId,
        [nextCombinationKey],
        variantId,
      );
      if (existingKeys.length > 0) {
        throw conflict(PRODUCT_VARIANT_ERROR_MESSAGES.DUPLICATE_COMBINATION);
      }
    }

    const updated = await this.repository.updateVariant(
      variantId,
      existing.productId,
      {
        ...(input.sku !== undefined ? { sku: input.sku } : {}),
        ...(input.price !== undefined ? { price: input.price } : {}),
        ...(input.compareAtPrice !== undefined
          ? { compareAtPrice: input.compareAtPrice }
          : {}),
        ...(nextCombinationKey !== undefined
          ? { combinationKey: nextCombinationKey }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.isDefault !== undefined
          ? { isDefault: input.isDefault }
          : {}),
        ...(nextAttributes ? { attributes: nextAttributes } : {}),
      },
    );

    const product = await this.repository.findProductById(existing.productId);
    await this.invalidateProductVariantCaches(
      existing.productId,
      product?.slug,
      variantId,
    );
    logger.info(
      { event: "product.variant.updated", variantId, adminId },
      "Product variant updated",
    );
    return toProductVariantDTO(updated);
  }

  async updateVariantStatus(
    variantId: string,
    input: UpdateVariantStatusInput,
    adminId?: string,
  ): Promise<ProductVariantDTO> {
    const existing = await this.repository.findVariantById(variantId);
    if (!existing) {
      throw notFoundError(PRODUCT_VARIANT_ERROR_MESSAGES.VARIANT_NOT_FOUND);
    }

    const updated = await this.repository.updateVariantStatus(
      variantId,
      input.status,
    );
    const product = await this.repository.findProductById(existing.productId);
    await this.invalidateProductVariantCaches(
      existing.productId,
      product?.slug,
      variantId,
    );
    logger.info(
      {
        event: "product.variant.status_updated",
        variantId,
        status: input.status,
        adminId,
      },
      "Product variant status updated",
    );
    return toProductVariantDTO(updated);
  }

  async deleteVariant(
    variantId: string,
    adminId?: string,
  ): Promise<{ archived: boolean }> {
    const existing = await this.repository.findVariantById(variantId);
    if (!existing) {
      throw notFoundError(PRODUCT_VARIANT_ERROR_MESSAGES.VARIANT_NOT_FOUND);
    }

    const referenced =
      await this.repository.isVariantReferencedByOrders(variantId);
    const product = await this.repository.findProductById(existing.productId);

    if (referenced) {
      await this.repository.updateVariantStatus(variantId, "ARCHIVED");
      await this.invalidateProductVariantCaches(
        existing.productId,
        product?.slug,
        variantId,
      );
      logger.info(
        { event: "product.variant.archived", variantId, adminId },
        "Product variant archived because it is referenced by orders",
      );
      return { archived: true };
    }

    await this.repository.deleteVariant(variantId, existing.productId);
    await this.invalidateProductVariantCaches(
      existing.productId,
      product?.slug,
      variantId,
    );
    logger.info(
      { event: "product.variant.deleted", variantId, adminId },
      "Product variant deleted",
    );
    return { archived: false };
  }

  private async invalidateAttributeCaches(): Promise<void> {
    await Promise.all([
      invalidateCachePattern(CACHE_KEYS.variants.attributesPattern),
      invalidateCachePattern("variants:product:*"),
      invalidateCachePattern("products:v3:*"),
    ]);
  }

  private async invalidateProductVariantCaches(
    productId: string,
    productSlug?: string,
    variantId?: string,
  ): Promise<void> {
    const keys = [
      CACHE_KEYS.variants.productList(productId),
      CACHE_KEYS.products.detail(productId),
      ...(productSlug ? [CACHE_KEYS.products.slug(productSlug)] : []),
      ...(variantId ? [CACHE_KEYS.variants.detail(variantId)] : []),
    ];
    await Promise.all([
      invalidateCacheKeys(...keys),
      invalidateCachePattern("products:v3:list:*"),
      invalidateCachePattern("products:v3:featured:*"),
      invalidateCachePattern(CACHE_KEYS.inventory.listPattern),
      invalidateCachePattern(CACHE_KEYS.inventory.lowStockPattern),
    ]);
  }

  private mapMutationError(error: unknown): Error {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return conflict(PRODUCT_VARIANT_ERROR_MESSAGES.DUPLICATE_SKU);
      }
    }
    return error instanceof Error ? error : new Error("Variant operation failed");
  }
}
