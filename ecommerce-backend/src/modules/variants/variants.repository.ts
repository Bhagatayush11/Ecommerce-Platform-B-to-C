import {
  InventoryTransactionType,
  Prisma,
  PrismaClient,
  ProductAttributeStatus,
  ProductVariantStatus,
} from "../../../generated/prisma";
import { APP_CONSTANTS } from "../../common/constants";
import {
  attributeValueSelect,
  attributeWithValuesSelect,
  variantSelect,
  type AttributeValueRecord,
  type AttributeWithValuesRecord,
  type VariantRecord,
} from "./variants.select";
import type { ListAttributesQueryInput } from "./variants.validation";

export interface CreateVariantRepoItem {
  sku: string;
  price: string;
  compareAtPrice: string | null;
  combinationKey: string;
  status: ProductVariantStatus;
  isDefault: boolean;
  attributes: Array<{ attributeId: string; attributeValueId: string }>;
  initialStock?: number;
  lowStockThreshold?: number;
}

export class VariantRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findProductById(productId: string) {
    return this.prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        name: true,
        slug: true,
        sku: true,
        status: true,
        hasVariants: true,
        category: { select: { isActive: true } },
      },
    });
  }

  createAttribute(data: {
    name: string;
    slug: string;
    status: ProductAttributeStatus;
  }): Promise<AttributeWithValuesRecord> {
    return this.prisma.productAttribute.create({
      data,
      select: attributeWithValuesSelect,
    });
  }

  findAttributes(
    filters: ListAttributesQueryInput,
  ): Promise<AttributeWithValuesRecord[]> {
    const where: Prisma.ProductAttributeWhereInput = {};
    if (filters.status) {
      where.status = filters.status;
    }
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search } },
        { slug: { contains: filters.search } },
      ];
    }

    return this.prisma.productAttribute.findMany({
      where,
      orderBy: [{ name: "asc" }],
      select: attributeWithValuesSelect,
    });
  }

  findAttributeById(id: string): Promise<AttributeWithValuesRecord | null> {
    return this.prisma.productAttribute.findUnique({
      where: { id },
      select: attributeWithValuesSelect,
    });
  }

  findAttributeBySlug(
    slug: string,
    excludingId?: string,
  ): Promise<{ id: string } | null> {
    return this.prisma.productAttribute.findFirst({
      where: {
        slug,
        ...(excludingId ? { id: { not: excludingId } } : {}),
      },
      select: { id: true },
    });
  }

  updateAttribute(
    id: string,
    data: { name?: string; slug?: string; status?: ProductAttributeStatus },
  ): Promise<AttributeWithValuesRecord> {
    return this.prisma.productAttribute.update({
      where: { id },
      data,
      select: attributeWithValuesSelect,
    });
  }

  countAttributeUsage(attributeId: string): Promise<number> {
    return this.prisma.productVariantAttribute.count({
      where: { attributeId },
    });
  }

  deleteAttribute(id: string): Promise<void> {
    return this.prisma.$transaction(async (tx) => {
      await tx.productAttributeValue.deleteMany({
        where: { attributeId: id },
      });
      await tx.productAttribute.delete({ where: { id } });
    });
  }

  createAttributeValue(data: {
    attributeId: string;
    value: string;
    slug: string;
    colorHex: string | null;
  }): Promise<AttributeValueRecord> {
    return this.prisma.productAttributeValue.create({
      data,
      select: attributeValueSelect,
    });
  }

  findAttributeValueById(
    valueId: string,
    attributeId?: string,
  ): Promise<AttributeValueRecord | null> {
    return this.prisma.productAttributeValue.findFirst({
      where: {
        id: valueId,
        ...(attributeId ? { attributeId } : {}),
      },
      select: attributeValueSelect,
    });
  }

  findAttributeValueBySlug(
    attributeId: string,
    slug: string,
    excludingId?: string,
  ): Promise<{ id: string } | null> {
    return this.prisma.productAttributeValue.findFirst({
      where: {
        attributeId,
        slug,
        ...(excludingId ? { id: { not: excludingId } } : {}),
      },
      select: { id: true },
    });
  }

  findAttributeValuesByIds(ids: string[]) {
    return this.prisma.productAttributeValue.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        attributeId: true,
        value: true,
        slug: true,
        colorHex: true,
        attribute: {
          select: {
            id: true,
            name: true,
            slug: true,
            status: true,
          },
        },
      },
    });
  }

  updateAttributeValue(
    id: string,
    data: { value?: string; slug?: string; colorHex?: string | null },
  ): Promise<AttributeValueRecord> {
    return this.prisma.productAttributeValue.update({
      where: { id },
      data,
      select: attributeValueSelect,
    });
  }

  countAttributeValueUsage(attributeValueId: string): Promise<number> {
    return this.prisma.productVariantAttribute.count({
      where: { attributeValueId },
    });
  }

  async deleteAttributeValue(id: string): Promise<void> {
    await this.prisma.productAttributeValue.delete({ where: { id } });
  }

  findVariantsByProductId(
    productId: string,
    activeOnly = false,
  ): Promise<VariantRecord[]> {
    return this.prisma.productVariant.findMany({
      where: {
        productId,
        ...(activeOnly ? { status: "ACTIVE" } : {}),
      },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      select: variantSelect,
    });
  }

  findVariantById(variantId: string): Promise<VariantRecord | null> {
    return this.prisma.productVariant.findUnique({
      where: { id: variantId },
      select: variantSelect,
    });
  }

  async skuExists(sku: string, excludingId?: string): Promise<boolean> {
    const existing = await this.prisma.productVariant.findFirst({
      where: {
        sku,
        ...(excludingId ? { id: { not: excludingId } } : {}),
      },
      select: { id: true },
    });
    return existing !== null;
  }

  async findExistingSkus(skus: string[]): Promise<string[]> {
    if (skus.length === 0) return [];
    const rows = await this.prisma.productVariant.findMany({
      where: { sku: { in: skus } },
      select: { sku: true },
    });
    return rows.map((row) => row.sku);
  }

  async findExistingCombinationKeys(
    productId: string,
    keys: string[],
    excludingId?: string,
  ): Promise<string[]> {
    if (keys.length === 0) return [];
    const rows = await this.prisma.productVariant.findMany({
      where: {
        productId,
        combinationKey: { in: keys },
        ...(excludingId ? { id: { not: excludingId } } : {}),
      },
      select: { combinationKey: true },
    });
    return rows.map((row) => row.combinationKey);
  }

  isVariantReferencedByOrders(variantId: string): Promise<boolean> {
    return this.prisma.orderItem
      .findFirst({
        where: { variantId },
        select: { id: true },
      })
      .then((row) => row !== null);
  }

  async createVariants(
    productId: string,
    items: CreateVariantRepoItem[],
    adminId?: string,
  ): Promise<VariantRecord[]> {
    return this.prisma.$transaction(async (tx) => {
      const hasDefaultInBatch = items.some((item) => item.isDefault);
      if (hasDefaultInBatch) {
        await tx.productVariant.updateMany({
          where: { productId, isDefault: true },
          data: { isDefault: false },
        });
      }

      const created: VariantRecord[] = [];
      for (const item of items) {
        const variant = await tx.productVariant.create({
          data: {
            productId,
            sku: item.sku,
            price: new Prisma.Decimal(item.price),
            compareAtPrice:
              item.compareAtPrice === null
                ? null
                : new Prisma.Decimal(item.compareAtPrice),
            combinationKey: item.combinationKey,
            status: item.status,
            isDefault: item.isDefault,
            attributes: {
              create: item.attributes.map((attr) => ({
                attributeId: attr.attributeId,
                attributeValueId: attr.attributeValueId,
              })),
            },
          },
          select: { id: true },
        });

        const initialStock = item.initialStock ?? 0;
        const lowStockThreshold =
          item.lowStockThreshold ??
          APP_CONSTANTS.INVENTORY_DEFAULT_LOW_STOCK_THRESHOLD;

        await tx.inventory.create({
          data: {
            productId,
            variantId: variant.id,
            totalStock: initialStock,
            reservedStock: 0,
            availableStock: initialStock,
            lowStockThreshold,
          },
        });

        if (initialStock > 0) {
          await tx.inventoryTransaction.create({
            data: {
              productId,
              variantId: variant.id,
              type: InventoryTransactionType.STOCK_ADDED,
              quantity: initialStock,
              previousStock: 0,
              newStock: initialStock,
              reason: "Initial variant stock",
              adminId: adminId ?? null,
            },
          });
        }

        const full = await tx.productVariant.findUnique({
          where: { id: variant.id },
          select: variantSelect,
        });
        if (full) {
          created.push(full);
        }
      }

      await tx.product.update({
        where: { id: productId },
        data: { hasVariants: true },
      });

      return created;
    });
  }

  async updateVariant(
    variantId: string,
    productId: string,
    data: {
      sku?: string;
      price?: string;
      compareAtPrice?: string | null;
      combinationKey?: string;
      status?: ProductVariantStatus;
      isDefault?: boolean;
      attributes?: Array<{ attributeId: string; attributeValueId: string }>;
    },
  ): Promise<VariantRecord> {
    return this.prisma.$transaction(async (tx) => {
      if (data.isDefault === true) {
        await tx.productVariant.updateMany({
          where: { productId, id: { not: variantId }, isDefault: true },
          data: { isDefault: false },
        });
      }

      if (data.attributes) {
        await tx.productVariantAttribute.deleteMany({
          where: { variantId },
        });
      }

      return tx.productVariant.update({
        where: { id: variantId },
        data: {
          ...(data.sku !== undefined ? { sku: data.sku } : {}),
          ...(data.price !== undefined
            ? { price: new Prisma.Decimal(data.price) }
            : {}),
          ...(data.compareAtPrice !== undefined
            ? {
                compareAtPrice:
                  data.compareAtPrice === null
                    ? null
                    : new Prisma.Decimal(data.compareAtPrice),
              }
            : {}),
          ...(data.combinationKey !== undefined
            ? { combinationKey: data.combinationKey }
            : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.isDefault !== undefined
            ? { isDefault: data.isDefault }
            : {}),
          ...(data.attributes
            ? {
                attributes: {
                  create: data.attributes.map((attr) => ({
                    attributeId: attr.attributeId,
                    attributeValueId: attr.attributeValueId,
                  })),
                },
              }
            : {}),
        },
        select: variantSelect,
      });
    });
  }

  async updateVariantStatus(
    variantId: string,
    status: ProductVariantStatus,
  ): Promise<VariantRecord> {
    return this.prisma.productVariant.update({
      where: { id: variantId },
      data: { status },
      select: variantSelect,
    });
  }

  async deleteVariant(variantId: string, productId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.inventoryTransaction.deleteMany({
        where: { variantId },
      });
      await tx.productVariant.delete({
        where: { id: variantId },
      });
      const remaining = await tx.productVariant.count({
        where: { productId },
      });
      if (remaining === 0) {
        await tx.product.update({
          where: { id: productId },
          data: { hasVariants: false },
        });
      }
    });
  }
}
