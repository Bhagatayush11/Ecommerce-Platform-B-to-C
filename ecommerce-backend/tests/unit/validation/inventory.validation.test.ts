import { describe, expect, it } from "vitest";
import { InventoryTransactionType } from "../../../generated/prisma";
import {
  addStockSchema,
  adjustStockSchema,
  inventoryProductParamsSchema,
  listInventorySchema,
  listInventoryTransactionsSchema,
  lowStockInventorySchema,
  productHistoryQuerySchema,
  removeStockSchema,
} from "../../../src/modules/inventory/inventory.validation";

describe("Inventory validation schemas", () => {
  it("validates productId route params", () => {
    expect(inventoryProductParamsSchema.safeParse({ productId: "prod-1" }).success).toBe(true);
    expect(inventoryProductParamsSchema.safeParse({ productId: "" }).success).toBe(false);
    expect(inventoryProductParamsSchema.safeParse({ productId: "a".repeat(31) }).success).toBe(false);
  });

  it("validates list inventory query with defaults and boolean coercion", () => {
    const parsed = listInventorySchema.parse({
      lowStock: "true",
      outOfStock: "false",
      sortBy: "availableStock",
      sortOrder: "asc",
    });

    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBe(20);
    expect(parsed.lowStock).toBe(true);
    expect(parsed.outOfStock).toBe(false);
    expect(parsed.sortBy).toBe("availableStock");
    expect(parsed.sortOrder).toBe("asc");
  });

  it("rejects excessive pagination limit", () => {
    expect(listInventorySchema.safeParse({ limit: 101 }).success).toBe(false);
    expect(lowStockInventorySchema.safeParse({ limit: 0 }).success).toBe(false);
  });

  it("validates addStockSchema strictly", () => {
    expect(addStockSchema.safeParse({ quantity: 20, reason: "Restock", lowStockThreshold: 5 }).success).toBe(true);
    expect(addStockSchema.safeParse({ quantity: 0 }).success).toBe(false);
    expect(addStockSchema.safeParse({ quantity: -5 }).success).toBe(false);
    expect(addStockSchema.safeParse({ quantity: 2.5 }).success).toBe(false);
    expect(addStockSchema.safeParse({ quantity: 5, extra: true }).success).toBe(false);
  });

  it("validates removeStockSchema requires reason and positive integer quantity", () => {
    expect(removeStockSchema.safeParse({ quantity: 5, reason: "Damaged" }).success).toBe(true);
    expect(removeStockSchema.safeParse({ quantity: 5 }).success).toBe(false);
    expect(removeStockSchema.safeParse({ quantity: 0, reason: "Damaged" }).success).toBe(false);
    expect(removeStockSchema.safeParse({ quantity: 5, reason: "a".repeat(501) }).success).toBe(false);
  });

  it("validates adjustStockSchema requires non-zero integer and reason", () => {
    expect(adjustStockSchema.safeParse({ adjustment: -5, reason: "Audit recount" }).success).toBe(true);
    expect(adjustStockSchema.safeParse({ adjustment: 10, reason: "Found stock" }).success).toBe(true);
    expect(adjustStockSchema.safeParse({ adjustment: 0, reason: "No change" }).success).toBe(false);
    expect(adjustStockSchema.safeParse({ adjustment: 1.5, reason: "Invalid" }).success).toBe(false);
    expect(adjustStockSchema.safeParse({ adjustment: -2 }).success).toBe(false);
  });

  it("validates transaction history filters and rejects invalid date ranges", () => {
    expect(
      listInventoryTransactionsSchema.safeParse({
        type: InventoryTransactionType.STOCK_ADDED,
        startDate: "2026-01-01T00:00:00.000Z",
        endDate: "2026-01-31T23:59:59.000Z",
      }).success,
    ).toBe(true);

    expect(
      listInventoryTransactionsSchema.safeParse({
        startDate: "not-a-date",
      }).success,
    ).toBe(false);

    expect(
      productHistoryQuerySchema.safeParse({
        startDate: "2026-02-01T00:00:00.000Z",
        endDate: "2026-01-01T00:00:00.000Z",
      }).success,
    ).toBe(false);
  });
});
