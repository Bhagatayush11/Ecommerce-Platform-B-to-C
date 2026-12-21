import { beforeEach, describe, expect, it, vi } from "vitest";
import { InventoryTransactionType } from "../../../generated/prisma";
import {
  CACHE_KEYS,
  INVENTORY_ERROR_MESSAGES,
} from "../../../src/common/constants";
import * as cache from "../../../src/common/utils/cache";
import {
  InsufficientReservedStockError,
  InsufficientStockError,
  InventoryNotFoundError,
  InventoryRepository,
  NegativeStockError,
} from "../../../src/modules/inventory/inventory.repository";
import { InventoryService } from "../../../src/modules/inventory/inventory.service";

vi.mock("../../../src/common/utils/cache", () => ({
  getCacheJson: vi.fn().mockResolvedValue(null),
  setCacheJson: vi.fn().mockResolvedValue(true),
  invalidateCacheKeys: vi.fn().mockResolvedValue(true),
  invalidateCachePattern: vi.fn().mockResolvedValue(true),
}));

const now = new Date("2026-12-21T00:00:00.000Z");

function makeInventoryRecord(overrides: Partial<{
  totalStock: number;
  reservedStock: number;
  availableStock: number;
  lowStockThreshold: number;
}> = {}) {
  return {
    id: "inv-1",
    productId: "prod-1",
    totalStock: 50,
    reservedStock: 0,
    availableStock: 50,
    lowStockThreshold: 10,
    createdAt: now,
    updatedAt: now,
    product: {
      id: "prod-1",
      name: "Test Product",
      sku: "TEST-001",
      status: "ACTIVE",
    },
    ...overrides,
  };
}

function makeTransactionRecord(overrides: Partial<{
  type: InventoryTransactionType;
  quantity: number;
  previousStock: number;
  newStock: number;
}> = {}) {
  return {
    id: "tx-1",
    productId: "prod-1",
    type: InventoryTransactionType.STOCK_ADDED,
    quantity: 20,
    previousStock: 50,
    newStock: 70,
    reason: "Restock",
    adminId: "admin-1",
    createdAt: now,
    product: { id: "prod-1", name: "Test Product", sku: "TEST-001" },
    admin: {
      id: "admin-1",
      firstName: "Admin",
      lastName: null,
      email: "admin@example.test",
    },
    ...overrides,
  };
}

function makeRepositoryMock() {
  return {
    findProductById: vi.fn(),
    findByProductId: vi.fn(),
    findMany: vi.fn(),
    findLowStock: vi.fn(),
    findTransactions: vi.fn(),
    addStock: vi.fn(),
    removeStock: vi.fn(),
    adjustStock: vi.fn(),
    reserveStock: vi.fn(),
    releaseReservedStock: vi.fn(),
    confirmStockSale: vi.fn(),
  };
}

describe("InventoryService", () => {
  let repo: ReturnType<typeof makeRepositoryMock>;
  let service: InventoryService;

  beforeEach(() => {
    vi.clearAllMocks();
    repo = makeRepositoryMock();
    service = new InventoryService(repo as unknown as InventoryRepository);
  });

  it("lists inventory and caches result", async () => {
    repo.findMany.mockResolvedValue({
      data: [makeInventoryRecord({ availableStock: 5, lowStockThreshold: 10 })],
      total: 1,
    });

    const result = await service.list({
      page: 1,
      limit: 20,
      sortBy: "updatedAt",
      sortOrder: "desc",
    });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].stockStatus).toBe("LOW_STOCK");
    expect(result.pagination.totalPages).toBe(1);
    expect(cache.setCacheJson).toHaveBeenCalledTimes(1);
  });

  it("returns cached inventory details without hitting repository", async () => {
    const cached = { id: "inv-1", productId: "prod-1", recentTransactions: [] };
    vi.mocked(cache.getCacheJson).mockResolvedValueOnce(cached);

    const result = await service.getByProductId("prod-1");
    expect(result).toBe(cached);
    expect(repo.findByProductId).not.toHaveBeenCalled();
  });

  it("throws 404 when inventory record does not exist", async () => {
    repo.findByProductId.mockResolvedValue(null);

    await expect(service.getByProductId("missing")).rejects.toMatchObject({
      statusCode: 404,
      message: INVENTORY_ERROR_MESSAGES.NOT_FOUND,
    });
  });

  it("throws 404 when adding stock for missing product", async () => {
    repo.findProductById.mockResolvedValue(null);

    await expect(
      service.addStock("missing", { quantity: 10 }, "admin-1"),
    ).rejects.toMatchObject({
      statusCode: 404,
      message: INVENTORY_ERROR_MESSAGES.PRODUCT_NOT_FOUND,
    });
  });

  it("adds stock and invalidates caches", async () => {
    repo.findProductById.mockResolvedValue({ id: "prod-1", name: "Test", sku: "T-1", status: "ACTIVE" });
    repo.addStock.mockResolvedValue({
      inventory: makeInventoryRecord({ totalStock: 70, availableStock: 70 }),
      transaction: makeTransactionRecord(),
      previousAvailableStock: 50,
      newAvailableStock: 70,
    });

    const result = await service.addStock(
      "prod-1",
      { quantity: 20, reason: "Restock" },
      "admin-1",
    );

    expect(result.availableStock).toBe(70);
    expect(result.stockStatus).toBe("IN_STOCK");
    expect(cache.invalidateCacheKeys).toHaveBeenCalledWith(
      CACHE_KEYS.inventory.detail("prod-1"),
    );
    expect(cache.invalidateCachePattern).toHaveBeenCalledWith(
      CACHE_KEYS.inventory.listPattern,
    );
    expect(cache.invalidateCachePattern).toHaveBeenCalledWith(
      CACHE_KEYS.inventory.lowStockPattern,
    );
  });

  it("maps insufficient stock error when removing stock", async () => {
    repo.findProductById.mockResolvedValue({ id: "prod-1", name: "Test", sku: "T-1", status: "ACTIVE" });
    repo.removeStock.mockRejectedValue(new InsufficientStockError());

    await expect(
      service.removeStock("prod-1", { quantity: 100, reason: "Damaged" }, "admin-1"),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: INVENTORY_ERROR_MESSAGES.INSUFFICIENT_STOCK,
    });
  });

  it("maps negative stock error when adjusting stock", async () => {
    repo.findProductById.mockResolvedValue({ id: "prod-1", name: "Test", sku: "T-1", status: "ACTIVE" });
    repo.adjustStock.mockRejectedValue(new NegativeStockError());

    await expect(
      service.adjustStock("prod-1", { adjustment: -60, reason: "Audit" }, "admin-1"),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: INVENTORY_ERROR_MESSAGES.NEGATIVE_STOCK,
    });
  });

  it("reserves, releases, and confirms stock sale with cache invalidation", async () => {
    repo.reserveStock.mockResolvedValue({
      inventory: makeInventoryRecord({ availableStock: 45, reservedStock: 5, totalStock: 50 }),
      transaction: makeTransactionRecord({ type: InventoryTransactionType.STOCK_RESERVED, quantity: -5 }),
      previousAvailableStock: 50,
      newAvailableStock: 45,
    });
    repo.releaseReservedStock.mockResolvedValue({
      inventory: makeInventoryRecord({ availableStock: 50, reservedStock: 0, totalStock: 50 }),
      transaction: makeTransactionRecord({ type: InventoryTransactionType.STOCK_RELEASED, quantity: 5 }),
      previousAvailableStock: 45,
      newAvailableStock: 50,
    });
    repo.confirmStockSale.mockResolvedValue({
      inventory: makeInventoryRecord({ availableStock: 45, reservedStock: 0, totalStock: 45 }),
      transaction: makeTransactionRecord({ type: InventoryTransactionType.STOCK_SOLD, quantity: -5 }),
      previousAvailableStock: 45,
      newAvailableStock: 45,
    });

    const reserved = await service.reserveStock("prod-1", 5, "ord-1");
    expect(reserved.availableStock).toBe(45);
    expect(reserved.reservedStock).toBe(5);

    const released = await service.releaseReservedStock("prod-1", 5, "ord-1");
    expect(released.availableStock).toBe(50);
    expect(released.reservedStock).toBe(0);

    const sold = await service.confirmStockSale("prod-1", 5, "ord-1");
    expect(sold.totalStock).toBe(45);
    expect(cache.invalidateCacheKeys).toHaveBeenCalledTimes(3);
  });

  it("rejects non-positive reservation quantity", async () => {
    await expect(service.reserveStock("prod-1", 0, "ord-1")).rejects.toMatchObject({
      statusCode: 400,
      message: INVENTORY_ERROR_MESSAGES.INVALID_QUANTITY,
    });
  });

  it("maps insufficient reserved stock and missing inventory errors", async () => {
    repo.releaseReservedStock.mockRejectedValueOnce(new InsufficientReservedStockError());
    await expect(
      service.releaseReservedStock("prod-1", 10, "ord-1"),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: INVENTORY_ERROR_MESSAGES.INSUFFICIENT_RESERVED_STOCK,
    });

    repo.reserveStock.mockRejectedValueOnce(new InventoryNotFoundError());
    await expect(
      service.reserveStock("prod-1", 1, "ord-1"),
    ).rejects.toMatchObject({
      statusCode: 404,
      message: INVENTORY_ERROR_MESSAGES.NOT_FOUND,
    });
  });
});
