import { describe, expect, it, vi } from "vitest";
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

  it("prevents deleting a category with subcategories", async () => {
    const repository = repositoryMock({
      findById: vi.fn().mockResolvedValue(category()),
      checkChildCategories: vi.fn().mockResolvedValue(true),
    });
    const service = new CategoryService(repository);

    await expect(service.delete(1)).rejects.toMatchObject({ statusCode: 400 });
  });
});
