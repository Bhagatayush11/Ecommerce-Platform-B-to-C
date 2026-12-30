import { describe, expect, it, vi } from "vitest";
import { buildCombinationKey } from "../../src/modules/variants/variants.dto";
import {
  createAttributeSchema,
  createAttributeValueSchema,
  createVariantsSchema,
  generateCombinationsSchema,
  updateVariantSchema,
} from "../../src/modules/variants/variants.validation";
import { VariantService } from "../../src/modules/variants/variants.service";
import type { VariantRepository } from "../../src/modules/variants/variants.repository";

describe("Variant DTO & Validation", () => {
  it("builds deterministic order-independent combination keys", () => {
    expect(buildCombinationKey(["val_size_m", "val_color_green"])).toBe(
      buildCombinationKey(["val_color_green", "val_size_m"]),
    );
  });

  it("validates attribute creation input", () => {
    expect(createAttributeSchema.safeParse({ name: "Colour" }).success).toBe(
      true,
    );
    expect(createAttributeSchema.safeParse({ name: "" }).success).toBe(false);
  });

  it("validates attribute value hex colour metadata", () => {
    expect(
      createAttributeValueSchema.safeParse({
        value: "Forest Green",
        colorHex: "#065F46",
      }).success,
    ).toBe(true);
    expect(
      createAttributeValueSchema.safeParse({
        value: "Forest Green",
        colorHex: "not-a-hex",
      }).success,
    ).toBe(false);
  });

  it("validates combination generator payload", () => {
    expect(
      generateCombinationsSchema.safeParse({
        attributes: [{ attributeId: "attr_1", valueIds: ["val_1", "val_2"] }],
      }).success,
    ).toBe(true);
    expect(
      generateCombinationsSchema.safeParse({ attributes: [] }).success,
    ).toBe(false);
  });

  it("validates variant create & update payloads", () => {
    expect(
      createVariantsSchema.safeParse({
        variants: [
          {
            sku: "TSH-GRN-M",
            price: "799.00",
            compareAtPrice: "999.00",
            attributeValueIds: ["val_1", "val_2"],
            initialStock: 10,
          },
        ],
      }).success,
    ).toBe(true);
    expect(
      createVariantsSchema.safeParse({
        variants: [
          {
            sku: "BAD SKU!",
            price: "799.00",
            attributeValueIds: ["val_1"],
          },
        ],
      }).success,
    ).toBe(false);
    expect(updateVariantSchema.safeParse({}).success).toBe(false);
  });
});

describe("VariantService business rules", () => {
  function createMockRepository(): VariantRepository {
    return {
      findProductById: vi.fn().mockResolvedValue({
        id: "prod_1",
        name: "Classic Tee",
        slug: "classic-tee",
        sku: "TSH",
        status: "ACTIVE",
        hasVariants: true,
        category: { isActive: true },
      }),
      findAttributeValuesByIds: vi.fn().mockResolvedValue([
        {
          id: "val_green",
          attributeId: "attr_color",
          value: "Green",
          slug: "green",
          colorHex: "#10B981",
          attribute: {
            id: "attr_color",
            name: "Colour",
            slug: "colour",
            status: "ACTIVE",
          },
        },
        {
          id: "val_m",
          attributeId: "attr_size",
          value: "M",
          slug: "m",
          colorHex: null,
          attribute: {
            id: "attr_size",
            name: "Size",
            slug: "size",
            status: "ACTIVE",
          },
        },
        {
          id: "val_l",
          attributeId: "attr_size",
          value: "L",
          slug: "l",
          colorHex: null,
          attribute: {
            id: "attr_size",
            name: "Size",
            slug: "size",
            status: "ACTIVE",
          },
        },
      ]),
      findExistingSkus: vi.fn().mockResolvedValue([]),
      findExistingCombinationKeys: vi.fn().mockResolvedValue([]),
      findVariantById: vi.fn(),
      isVariantReferencedByOrders: vi.fn().mockResolvedValue(false),
      updateVariantStatus: vi.fn(),
      deleteVariant: vi.fn(),
    } as unknown as VariantRepository;
  }

  it("generates cartesian combinations with suggested SKUs", async () => {
    const repo = createMockRepository();
    const service = new VariantService(repo);
    const combos = await service.generateCombinations("prod_1", {
      attributes: [
        { attributeId: "attr_color", valueIds: ["val_green"] },
        { attributeId: "attr_size", valueIds: ["val_m", "val_l"] },
      ],
    });
    expect(combos).toHaveLength(2);
    expect(combos[0]?.suggestedSku).toBe("TSH-GREEN-M");
    expect(combos[1]?.suggestedSku).toBe("TSH-GREEN-L");
  });

  it("rejects duplicate SKUs within the same batch", async () => {
    const repo = createMockRepository();
    const service = new VariantService(repo);
    await expect(
      service.createVariants("prod_1", {
        variants: [
          {
            sku: "TSH-DUP",
            price: "799.00",
            attributeValueIds: ["val_green", "val_m"],
          },
          {
            sku: "TSH-DUP",
            price: "899.00",
            attributeValueIds: ["val_green", "val_l"],
          },
        ],
      }),
    ).rejects.toThrow(/SKU/i);
  });

  it("rejects duplicate attribute combinations within the same batch", async () => {
    const repo = createMockRepository();
    const service = new VariantService(repo);
    await expect(
      service.createVariants("prod_1", {
        variants: [
          {
            sku: "TSH-1",
            price: "799.00",
            attributeValueIds: ["val_green", "val_m"],
          },
          {
            sku: "TSH-2",
            price: "799.00",
            attributeValueIds: ["val_m", "val_green"],
          },
        ],
      }),
    ).rejects.toThrow(/combination/i);
  });

  it("rejects compareAtPrice lower than price", async () => {
    const repo = createMockRepository();
    const service = new VariantService(repo);
    await expect(
      service.createVariants("prod_1", {
        variants: [
          {
            sku: "TSH-BAD-PRICE",
            price: "999.00",
            compareAtPrice: "799.00",
            attributeValueIds: ["val_green", "val_m"],
          },
        ],
      }),
    ).rejects.toThrow(/compare-at/i);
  });

  it("archives instead of hard-deleting a variant referenced by orders", async () => {
    const repo = createMockRepository();
    vi.mocked(repo.findVariantById).mockResolvedValue({
      id: "var_1",
      productId: "prod_1",
    } as never);
    vi.mocked(repo.isVariantReferencedByOrders).mockResolvedValue(true);
    vi.mocked(repo.updateVariantStatus).mockResolvedValue({} as never);

    const service = new VariantService(repo);
    const result = await service.deleteVariant("var_1", "admin_1");

    expect(result).toEqual({ archived: true });
    expect(repo.updateVariantStatus).toHaveBeenCalledWith("var_1", "ARCHIVED");
    expect(repo.deleteVariant).not.toHaveBeenCalled();
  });
});
