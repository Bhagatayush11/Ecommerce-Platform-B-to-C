import { describe, expect, it } from "vitest";
import {
  detectProductImageMimeType,
  reorderProductImagesSchema,
  updateProductImageSchema,
  uploadProductImagesMetadataSchema,
} from "../../../src/modules/product-images/product-images.validation";

describe("Product image validation", () => {
  it("parses per-image alt text metadata from multipart form data", () => {
    expect(
      uploadProductImagesMetadataSchema.parse({
        altTexts: JSON.stringify(["Front view", null]),
      }),
    ).toEqual({ altTexts: ["Front view", null] });
  });

  it("rejects malformed or unexpected upload metadata", () => {
    expect(() =>
      uploadProductImagesMetadataSchema.parse({ altTexts: "not-json" }),
    ).toThrow();
    expect(() =>
      uploadProductImagesMetadataSchema.parse({
        altTexts: "[]",
        publicId: "client-controlled",
      }),
    ).toThrow();
  });

  it("requires non-empty image updates and non-negative positions", () => {
    expect(() => updateProductImageSchema.parse({})).toThrow();
    expect(() =>
      updateProductImageSchema.parse({ position: -1 }),
    ).toThrow();
    expect(
      updateProductImageSchema.parse({ altText: " Front view ", position: 0 }),
    ).toEqual({ altText: "Front view", position: 0 });
  });

  it("rejects duplicate IDs in image reorder requests", () => {
    expect(() =>
      reorderProductImagesSchema.parse({
        imageIds: ["image-a", "image-a"],
      }),
    ).toThrow();
  });

  it("detects JPEG, PNG, and WebP signatures", () => {
    expect(
      detectProductImageMimeType(Buffer.from([0xff, 0xd8, 0xff, 0xe0])),
    ).toBe("image/jpeg");
    expect(
      detectProductImageMimeType(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ),
    ).toBe("image/png");
    expect(detectProductImageMimeType(Buffer.from("RIFF0000WEBP"))).toBe(
      "image/webp",
    );
    expect(detectProductImageMimeType(Buffer.from("not-an-image"))).toBeNull();
  });
});
