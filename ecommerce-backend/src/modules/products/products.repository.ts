import { Prisma, PrismaClient } from "../../../generated/prisma";
import type {
  CreateProductInput,
  ListProductsInput,
  UpdateProductInput,
} from "./products.validation";
import {
  productListSelect,
  productSelect,
  ProductListRecord,
  ProductRecord,
} from "./products.select";
import type { ProductCategoryDTO } from "./products.dto";

export class ProductRepository {
  constructor(private readonly prisma: PrismaClient) {}

  create(
    data: CreateProductInput,
    categorySnapshot: ProductCategoryDTO,
  ): Promise<ProductRecord> {
    return this.prisma.product.create({
      data: {
        name: data.name,
        slug: data.slug as string,
        sku: data.sku,
        description: data.description,
        shortDescription: data.shortDescription,
        brand: data.brand,
        price: new Prisma.Decimal(data.price),
        compareAtPrice:
          data.compareAtPrice == null
            ? null
            : new Prisma.Decimal(data.compareAtPrice),
        categoryId: data.categoryId,
        categorySnapshot: {
          name: categorySnapshot.name,
          slug: categorySnapshot.slug,
          isActive: categorySnapshot.isActive,
        },
        status: data.status,
        isFeatured: data.isFeatured,
      },
      select: productSelect,
    });
  }

  findById(id: string): Promise<ProductRecord | null> {
    return this.prisma.product.findUnique({
      where: { id },
      select: productSelect,
    });
  }

  findBySlug(slug: string): Promise<ProductRecord | null> {
    return this.prisma.product.findUnique({
      where: { slug },
      select: productSelect,
    });
  }

  findBySku(sku: string): Promise<ProductRecord | null> {
    return this.prisma.product.findUnique({
      where: { sku },
      select: productSelect,
    });
  }

  findCategoryById(
    id: number,
  ): Promise<
    { id: number; name: string; slug: string; isActive: boolean } | null
  > {
    return this.prisma.category.findUnique({
      where: { id },
      select: { id: true, name: true, slug: true, isActive: true },
    });
  }

  async findMany(
    filters: ListProductsInput,
    includeAllStatuses: boolean,
  ): Promise<{ data: ProductListRecord[]; total: number }> {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const sortBy = filters.sortBy ?? "createdAt";
    const sortOrder = filters.sortOrder ?? "desc";
    const where: Prisma.ProductWhereInput = {};

    if (!includeAllStatuses) {
      where.status = "ACTIVE";
      where.categorySnapshot = { path: "$.isActive", equals: true };
    } else if (filters.status !== undefined) {
      where.status = filters.status;
    }

    if (filters.categoryId !== undefined) {
      where.categoryId = filters.categoryId;
    }
    if (filters.brand !== undefined) {
      where.brand = filters.brand;
    }
    if (filters.isFeatured !== undefined) {
      where.isFeatured = filters.isFeatured;
    }
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      where.price = {};
      if (filters.minPrice !== undefined) {
        where.price.gte = new Prisma.Decimal(filters.minPrice);
      }
      if (filters.maxPrice !== undefined) {
        where.price.lte = new Prisma.Decimal(filters.maxPrice);
      }
    }
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search } },
        { sku: { contains: filters.search } },
      ];
    } else if (filters.sku) {
      where.sku = { contains: filters.sku };
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
        select: productListSelect,
      }),
      this.prisma.product.count({ where }),
    ]);

    return { data, total };
  }

  async findFeatured(
    page: number,
    limit: number,
  ): Promise<{ data: ProductListRecord[]; total: number }> {
    const where: Prisma.ProductWhereInput = {
      status: "ACTIVE",
      isFeatured: true,
      categorySnapshot: { path: "$.isActive", equals: true },
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: productListSelect,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { data, total };
  }

  update(
    id: string,
    data: UpdateProductInput,
    categorySnapshot?: ProductCategoryDTO,
  ): Promise<ProductRecord> {
    return this.prisma.product.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.slug !== undefined ? { slug: data.slug } : {}),
        ...(data.sku !== undefined ? { sku: data.sku } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.shortDescription !== undefined
          ? { shortDescription: data.shortDescription }
          : {}),
        ...(data.brand !== undefined ? { brand: data.brand } : {}),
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
        ...(data.categoryId !== undefined
          ? { categoryId: data.categoryId }
          : {}),
        ...(categorySnapshot
          ? {
              categorySnapshot: {
                name: categorySnapshot.name,
                slug: categorySnapshot.slug,
                isActive: categorySnapshot.isActive,
              },
            }
          : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.isFeatured !== undefined
          ? { isFeatured: data.isFeatured }
          : {}),
      },
      select: productSelect,
    });
  }

  async archive(id: string): Promise<ProductRecord> {
    return this.prisma.product.update({
      where: { id },
      data: { status: "ARCHIVED" },
      select: productSelect,
    });
  }

  async checkSkuExists(sku: string, excludingId?: string): Promise<boolean> {
    const product = await this.prisma.product.findFirst({
      where: {
        sku,
        ...(excludingId ? { id: { not: excludingId } } : {}),
      },
      select: { id: true },
    });
    return product !== null;
  }

  async checkSlugExists(slug: string, excludingId?: string): Promise<boolean> {
    const product = await this.prisma.product.findFirst({
      where: {
        slug,
        ...(excludingId ? { id: { not: excludingId } } : {}),
      },
      select: { id: true },
    });
    return product !== null;
  }

  async checkReferencedByOtherEntities(_id: string): Promise<boolean> {
    return false;
  }
}