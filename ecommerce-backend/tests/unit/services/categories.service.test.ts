import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "../../../generated/prisma";
import { invalidateCachePattern } from "../../../src/common/utils/cache";
import { CategoryRepository } from "../../../src/modules/categories/categories.repository";
import { CategoryService } from "../../../src/modules/categories/categories.service";

vi.mock("../../../src/common/utils/cache", () => ({
  getCacheJson: vi.fn().mockResolvedValue(null),
  setCacheJson: vi.fn().mockResolvedValue(true),
  invalidateCacheKeys: vi.fn().mockResolvedValue(true),
  invalidateCachePattern: vi.fn().mockResolvedValue(true),
}));

function category(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    name: "Electronics",
    slug: "electronics",
    description: null,
    imageUrl: null,
    parentId: null,
    isActive: true,
    createdAt: new Date("2026-12-14T00:00:00.000Z"),
    updatedAt: new Date("2026-12-14T00:00:00.000Z"),
    ...overrides,
  };
}

function repositoryMock(overrides: Record<string, unknown>) {
  return {
    checkSlugExists: vi.fn().mockResolvedValue(false),
    checkNameExists: vi.fn().mockResolvedValue(false),
    findById: vi.fn(),
    findBySlug: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    checkChildCategories: vi.fn().mockResolvedValue(false),
    checkProductsUsingCategory: vi.fn().mockResolvedValue(false),
    ...overrides,
  } as unknown as CategoryRepository;
}

describe("CategoryService", () => {
  it("creates a category and generates a slug", async () => {
    const created = category();
    const repository = repositoryMock({
      create: vi.fn().mockResolvedValue(created),
    });
    const service = new CategoryService(repository);

    const result = await service.create({
      name: "Electronics",
      isActive: true,
      parentId: null,
    });

    expect(result.id).toBe(1);
    expect(result.slug).toBe("electronics");
  });

  it("rejects duplicate slugs", async () => {
    const repository = repositoryMock({
      checkSlugExists: vi.fn().mockResolvedValue(true),
    });
    const service = new CategoryService(repository);

    await expect(
      service.create({ name: "Electronics", slug: "electronics", isActive: true }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("validates parent existence", async () => {
    const repository = repositoryMock({
      findById: vi.fn().mockResolvedValue(null),
    });
    const service = new CategoryService(repository);

    await expect(
      service.create({ name: "Phones", isActive: true, parentId: 99 }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("prevents circular hierarchy updates", async () => {
    const existing = category({ id: 1 });
    const parent = category({ id: 2, parentId: 1 });
    const repository = repositoryMock({
      findById: vi.fn().mockImplementation(async (id: number) =>
        id === 1 ? existing : parent,
      ),
    });
    const service = new CategoryService(repository);

    await expect(service.update(1, { parentId: 2 })).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it("syncs product category snapshots in the category update transaction", async () => {
    const updated = category({ name: "Books", slug: "books", isActive: false });
    const transaction = {
      category: { update: vi.fn().mockResolvedValue(updated) },
      product: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
    };
    const prisma = {
      $transaction: vi.fn(
        (callback: (client: typeof transaction) => Promise<unknown>) =>
          callback(transaction),
      ),
    };
    const repository = new CategoryRepository(
      prisma as unknown as PrismaClient,
    );

    await repository.update(1, { isActive: false });

    expect(transaction.product.updateMany).toHaveBeenCalledWith({
      where: { categoryId: 1 },
      data: {
        categorySnapshot: {
          name: "Books",
          slug: "books",
          isActive: false,
        },
      },
    });
  });

  it("invalidates product caches when category snapshot fields change", async () => {
    const existing = category();
    const updated = category({ name: "Consumer Electronics" });
    const repository = repositoryMock({
      findById: vi.fn().mockResolvedValue(existing),
      update: vi.fn().mockResolvedValue(updated),
    });
    vi.mocked(invalidateCachePattern).mockClear();
    const service = new CategoryService(repository);

    await service.update(1, { name: updated.name });

    expect(invalidateCachePattern).toHaveBeenCalledWith("products:v2:*");
  });

  it("prevents deleting a category with subcategories", async () => {
    const repository = repositoryMock({
      findById: vi.fn().mockResolvedValue(category()),
      checkChildCategories: vi.fn().mockResolvedValue(true),
    });
    const service = new CategoryService(repository);

    await expect(service.delete(1)).rejects.toMatchObject({ statusCode: 400 });
  });
});
