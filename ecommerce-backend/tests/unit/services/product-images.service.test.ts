import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProductImageRepository } from "../../../src/modules/product-images/product-images.repository";
import { ProductImageService } from "../../../src/modules/product-images/product-images.service";

const cloudinaryMocks = vi.hoisted(() => ({
  deleteProductImage: vi.fn(),
  isCloudinaryConfigured: vi.fn(),
  uploadProductImage: vi.fn(),
}));

vi.mock("../../../src/config/cloudinary", () => ({
  CloudinaryNotConfiguredError: class CloudinaryNotConfiguredError extends Error {},
  CloudinaryOperationError: class CloudinaryOperationError extends Error {},
  deleteProductImage: cloudinaryMocks.deleteProductImage,
  isCloudinaryConfigured: cloudinaryMocks.isCloudinaryConfigured,
  uploadProductImage: cloudinaryMocks.uploadProductImage,
}));

vi.mock("../../../src/common/utils/cache", () => ({
  getCacheJson: vi.fn().mockResolvedValue(null),
  setCacheJson: vi.fn().mockResolvedValue(true),
  invalidateCacheKeys: vi.fn().mockResolvedValue(true),
  invalidateCachePattern: vi.fn().mockResolvedValue(true),
}));

function image(overrides: Record<string, unknown> = {}) {
  return {
    id: "image_1",
    productId: "product_1",
    imageUrl: "https://res.cloudinary.com/demo/image/upload/front.webp",
    publicId: "products/product_1/front",
    altText: "Front view",
    isPrimary: true,
    position: 0,
    deletionPending: false,
    createdAt: new Date("2026-12-18T00:00:00.000Z"),
    updatedAt: new Date("2026-12-18T00:00:00.000Z"),
    ...overrides,
  };
}

function productContext(overrides: Record<string, unknown> = {}) {
  return {
    id: "product_1",
    slug: "sample-product",
    status: "ACTIVE",
    category: { isActive: true },
    ...overrides,
  };
}

function repositoryMock(overrides: Record<string, unknown> = {}) {
  return {
    findProductContext: vi.fn().mockResolvedValue(productContext()),
    findManyByProductId: vi.fn().mockResolvedValue([image()]),
    findById: vi.fn().mockResolvedValue(image()),
    findByIdWithVisibility: vi.fn().mockResolvedValue({
      ...image(),
      product: { status: "ACTIVE", category: { isActive: true } },
    }),
    countByProductId: vi.fn().mockResolvedValue(0),
    countOtherReferences: vi.fn().mockResolvedValue(0),
    createUploadedImages: vi.fn().mockResolvedValue([image()]),
    updateImage: vi.fn().mockResolvedValue(image()),
    setPrimary: vi.fn().mockResolvedValue(image()),
    reorder: vi.fn().mockResolvedValue([image()]),
    markDeletionPending: vi.fn().mockResolvedValue({
      image: image({ deletionPending: true, isPrimary: false }),
      wasPrimary: true,
      wasAlreadyPending: false,
    }),
    restoreDeletion: vi.fn().mockResolvedValue(image()),
    completeDeletion: vi.fn().mockResolvedValue(1),
    ...overrides,
  } as unknown as ProductImageRepository;
}

describe("ProductImageService", () => {
  beforeEach(() => {
    cloudinaryMocks.deleteProductImage.mockReset().mockResolvedValue(undefined);
    cloudinaryMocks.isCloudinaryConfigured.mockReset().mockReturnValue(true);
    cloudinaryMocks.uploadProductImage.mockReset().mockResolvedValue({
      imageUrl: "https://res.cloudinary.com/demo/image/upload/front.webp",
      publicId: "products/product_1/front",
    });
  });

  it("rejects images for products that are not publicly visible", async () => {
    const repository = repositoryMock({
      findProductContext: vi.fn().mockResolvedValue(
        productContext({ category: { isActive: false } }),
      ),
    });
    const service = new ProductImageService(repository);

    await expect(service.listByProduct("product_1")).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it("rejects a MIME type that does not match the file signature", async () => {
    const service = new ProductImageService(repositoryMock());

    await expect(
      service.upload(
        "product_1",
        [
          {
            buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
            mimetype: "image/jpeg",
            size: 8,
          },
        ],
      ),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(cloudinaryMocks.uploadProductImage).not.toHaveBeenCalled();
  });

  it("cleans up Cloudinary assets when database persistence fails", async () => {
    const repository = repositoryMock({
      createUploadedImages: vi.fn().mockRejectedValue(new Error("database down")),
    });
    const service = new ProductImageService(repository);

    await expect(
      service.upload("product_1", [
        {
          buffer: Buffer.from("RIFF0000WEBP"),
          mimetype: "image/webp",
          size: 12,
        },
      ]),
    ).rejects.toMatchObject({ statusCode: 500 });

    expect(cloudinaryMocks.deleteProductImage).toHaveBeenCalledWith(
      "products/product_1/front",
    );
  });

  it("rejects attempts to set another product's image as primary", async () => {
    const repository = repositoryMock({
      findById: vi.fn().mockResolvedValue(
        image({ productId: "other_product" }),
      ),
    });
    const service = new ProductImageService(repository);

    await expect(
      service.setPrimary("product_1", "image_1"),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(repository.setPrimary).not.toHaveBeenCalled();
  });

  it("restores image metadata if Cloudinary deletion fails", async () => {
    cloudinaryMocks.deleteProductImage.mockRejectedValue(
      new Error("provider unavailable"),
    );
    const repository = repositoryMock();
    const service = new ProductImageService(repository);

    await expect(service.delete("image_1")).rejects.toMatchObject({
      statusCode: 503,
    });
    expect(repository.restoreDeletion).toHaveBeenCalledWith("image_1", true);
    expect(repository.completeDeletion).not.toHaveBeenCalled();
  });
});
