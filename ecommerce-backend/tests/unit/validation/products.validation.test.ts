import { describe, expect, it } from "vitest";
import {
  createProductSchema,
  listProductsSchema,
  updateProductSchema,
} from "../../../src/modules/products/products.validation";

describe("Product validation", () => {
  it("accepts a valid product payload", () => {
    const result = createProductSchema.parse({
      name: "Wireless Headphones",
      sku: "WH-100",
      price: "4999.00",
      compareAtPrice: "5999.00",
      categoryId: 1,
      status: "ACTIVE",
      isFeatured: true,
    });

    expect(result.slug).toBeUndefined();
  });

  it("rejects compare-at price below product price", () => {
    expect(() =>
      createProductSchema.parse({
        name: "Wireless Headphones",
        sku: "WH-100",
        price: "4999.00",
        compareAtPrice: "3999.00",
        categoryId: 1,
      }),
    ).toThrow();
  });

  it("rejects empty product updates", () => {
    expect(() => updateProductSchema.parse({})).toThrow();
  });

  it("normalizes pagination and rejects invalid price ranges", () => {
    const result = listProductsSchema.parse({
      page: "2",
      limit: "500",
      sortBy: "price",
      sortOrder: "asc",
    });
    expect(result.page).toBe(2);
    expect(result.limit).toBe(100);

    expect(() =>
      listProductsSchema.parse({
        minPrice: "500",
        maxPrice: "100",
      }),
    ).toThrow();
  });
});
