import { Prisma, PrismaClient } from "../../../generated/prisma";
import type {
  CreateCategoryInput,
  ListCategoriesInput,
  UpdateCategoryInput,
} from "./categories.validation";

export type CategoryRecord = Prisma.CategoryGetPayload<Record<string, never>>;

export class CategoryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  create(data: CreateCategoryInput): Promise<CategoryRecord> {
    return this.prisma.category.create({
      data: {
        name: data.name,
        slug: data.slug as string,
        description: data.description,
        imageUrl: data.imageUrl,
        parentId: data.parentId,
        isActive: data.isActive,
      },
    });
  }

  findById(id: number): Promise<CategoryRecord | null> {
    return this.prisma.category.findUnique({ where: { id } });
  }

  findBySlug(slug: string): Promise<CategoryRecord | null> {
    return this.prisma.category.findUnique({ where: { slug } });
  }

  findByName(name: string): Promise<CategoryRecord | null> {
    return this.prisma.category.findFirst({ where: { name } });
  }

  async findMany(
    filters: ListCategoriesInput,
    includeInactive: boolean,
  ): Promise<{ data: CategoryRecord[]; total: number }> {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const sortBy = filters.sortBy ?? "createdAt";
    const sortOrder = filters.sortOrder ?? "desc";
    const where: Prisma.CategoryWhereInput = {};
    if (!includeInactive) where.isActive = true;
    if (filters.isActive !== undefined && includeInactive) {
      where.isActive = filters.isActive;
    }
    if (filters.parentId !== undefined) where.parentId = filters.parentId;
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search } },
        { slug: { contains: filters.search } },
      ];
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.category.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.category.count({ where }),
    ]);
    return { data, total };
  }

  update(id: number, data: UpdateCategoryInput): Promise<CategoryRecord> {
    return this.prisma.$transaction(async (transaction) => {
      const category = await transaction.category.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.slug !== undefined ? { slug: data.slug } : {}),
          ...(data.description !== undefined
            ? { description: data.description }
            : {}),
          ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl } : {}),
          ...(data.parentId !== undefined ? { parentId: data.parentId } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
      });

      if (
        data.name !== undefined ||
        data.slug !== undefined ||
        data.isActive !== undefined
      ) {
        await transaction.product.updateMany({
          where: { categoryId: id },
          data: {
            categorySnapshot: {
              name: category.name,
              slug: category.slug,
              isActive: category.isActive,
            },
          },
        });
      }

      return category;
    });
  }

  delete(id: number): Promise<CategoryRecord> {
    return this.prisma.category.delete({ where: { id } });
  }

  async checkSlugExists(slug: string, excludingId?: number): Promise<boolean> {
    const category = await this.prisma.category.findFirst({
      where: { slug, ...(excludingId ? { id: { not: excludingId } } : {}) },
      select: { id: true },
    });
    return category !== null;
  }

  async checkNameExists(name: string, excludingId?: number): Promise<boolean> {
    const category = await this.prisma.category.findFirst({
      where: { name, ...(excludingId ? { id: { not: excludingId } } : {}) },
      select: { id: true },
    });
    return category !== null;
  }

  async checkChildCategories(id: number): Promise<boolean> {
    return (
      (await this.prisma.category.count({ where: { parentId: id } })) > 0
    );
  }

  async checkProductsUsingCategory(id: number): Promise<boolean> {
    return (
      (await this.prisma.product.count({ where: { categoryId: id } })) > 0
    );
  }
}