import { describe, expect, it, vi } from "vitest";
import { ProductRepository } from "../../../src/modules/products/products.repository";
import { ProductService } from "../../../src/modules/products/products.service";

vi.mock("../../../src/common/utils/cache", () => ({
  getCacheJson: vi.fn().mockResolvedValue(null),
  setCacheJson: vi.fn().mockResolvedValue(true),
  invalidateCacheKeys: vi.fn().mockResolvedValue(true),
  invalidateCachePattern: vi.fn().mockResolvedValue(true),
}));

function product(overrides: Record<string, unknown> = {}) {
  return {
    id: "product_1",
    name: "Wireless Headphones",
    slug: "wireless-headphones",
    sku: "WH-100",
    description: null,
    shortDescription: null,
    brand: "Example",
    price: { toFixed: () => "4999.00" },
    compareAtPrice: { toFixed: () => "5999.00" },
    categoryId: 1,
    categorySnapshot: {
      name: "Electronics",
      slug: "electronics",
      isActive: true,
    },
    images: [],
    status: "ACTIVE",
    isFeatured: true,
    createdAt: new Date("2026-12-14T00:00:00.000Z"),
    updatedAt: new Date("2026-12-14T00:00:00.000Z"),
    ...overrides,
  };
}

function repositoryMock(overrides: Record<string, unknown>) {
  return {
    create: vi.fn(),
    findById: vi.fn(),
    findBySlug: vi.fn(),
    findMany: vi.fn(),
    findFeatured: vi.fn(),
    findCategoryById: vi.fn().mockResolvedValue({
      id: 1,
      name: "Electronics",
      slug: "electronics",
      isActive: true,
    }),
    update: vi.fn(),
    archive: vi.fn(),
    checkSkuExists: vi.fn().mockResolvedValue(false),
    checkSlugExists: vi.fn().mockResolvedValue(false),
    checkReferencedByOtherEntities: vi.fn().mockResolvedValue(false),
    ...overrides,
  } as unknown as ProductRepository;
}

describe("ProductService", () => {
  it("creates a product and generates a slug", async () => {
    const created = product();
    const repository = repositoryMock({
      create: vi.fn().mockResolvedValue(created),
    });
    const service = new ProductService(repository);

    const result = await service.create({
      name: "Wireless Headphones",
      sku: "WH-100",
      price: "4999.00",
      categoryId: 1,
      status: "ACTIVE",
      isFeatured: true,
    });

    expect(result.slug).toBe("wireless-headphones");
    expect(result.category).toEqual({
      name: "Electronics",
      slug: "electronics",
      isActive: true,
    });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ categoryId: 1 }),
      { name: "Electronics", slug: "electronics", isActive: true },
    );
  });

  it("rejects duplicate SKU", async () => {
    const repository = repositoryMock({
      checkSkuExists: vi.fn().mockResolvedValue(true),
    });
    const service = new ProductService(repository);

    await expect(
      service.create({
        name: "Wireless Headphones",
        sku: "WH-100",
        price: "4999.00",
        categoryId: 1,
        status: "DRAFT",
        isFeatured: false,
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("rejects inactive categories", async () => {
    const repository = repositoryMock({
      findCategoryById: vi.fn().mockResolvedValue({
        id: 1,
        name: "Electronics",
        slug: "electronics",
        isActive: false,
      }),
    });
    const service = new ProductService(repository);

    await expect(
      service.create({
        name: "Wireless Headphones",
        sku: "WH-100",
        price: "4999.00",
        categoryId: 1,
        status: "DRAFT",
        isFeatured: false,
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("refreshes the category snapshot when a product is reassigned", async () => {
    const updated = product({
      categoryId: 2,
      categorySnapshot: {
        name: "Books",
        slug: "books",
        isActive: true,
      },
    });
    const repository = repositoryMock({
      findById: vi.fn().mockResolvedValue(product()),
      findCategoryById: vi.fn().mockResolvedValue({
        id: 2,
        name: "Books",
        slug: "books",
        isActive: true,
      }),
      update: vi.fn().mockResolvedValue(updated),
    });
    const service = new ProductService(repository);

    const result = await service.update("product_1", { categoryId: 2 });

    expect(result.category).toEqual({
      name: "Books",
      slug: "books",
      isActive: true,
    });
    expect(repository.update).toHaveBeenCalledWith(
      "product_1",
      { categoryId: 2 },
      { name: "Books", slug: "books", isActive: true },
    );
  });

  it("archives a product instead of deleting it", async () => {
    const existing = product();
    const archived = product({ status: "ARCHIVED" });
    const repository = repositoryMock({
      findById: vi.fn().mockResolvedValue(existing),
      archive: vi.fn().mockResolvedValue(archived),
    });
    const service = new ProductService(repository);

    await service.delete(existing.id);

    expect(repository.archive).toHaveBeenCalledWith(existing.id);
  });

  it("includes ordered image details and the primary image on product details", async () => {
    const images = [
      {
        id: "image_1",
        imageUrl: "https://images.example.test/front.jpg",
        altText: "Front",
        isPrimary: true,
        position: 0,
      },
      {
        id: "image_2",
        imageUrl: "https://images.example.test/side.jpg",
        altText: "Side",
        isPrimary: false,
        position: 1,
      },
    ];
    const repository = repositoryMock({
      findBySlug: vi.fn().mockResolvedValue(product({ images })),
    });
    const service = new ProductService(repository);

    const result = await service.getBySlug("wireless-headphones");

    expect(result.primaryImage).toEqual(images[0]);
    expect(result.images).toEqual(images);
  });

  it("includes only the primary image summary on product list items", async () => {
    const primaryImage = {
      id: "image_1",
      imageUrl: "https://images.example.test/front.jpg",
      altText: "Front",
      isPrimary: true,
      position: 0,
    };
    const repository = repositoryMock({
      findMany: vi.fn().mockResolvedValue({
        data: [product({ images: [primaryImage] })],
        total: 1,
      }),
    });
    const service = new ProductService(repository);

    const result = await service.list({
      page: 1,
      limit: 10,
      isFeatured: false,
      sortBy: "createdAt",
      sortOrder: "desc",
    });

    expect(result.data[0].primaryImage).toEqual(primaryImage);
    expect(result.data[0]).not.toHaveProperty("images");
  });
});
