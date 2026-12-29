import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  OrderStatusActorType,
  PaymentStatus,
  Prisma,
} from "../../../generated/prisma";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
  CACHE_KEYS,
  ORDER_ERROR_MESSAGES,
  ORDER_STATUS_ACTOR_TYPES,
  ORDER_STATUS_CODES,
  type OrderStatusCode,
} from "../../../src/common/constants";
import * as cache from "../../../src/common/utils/cache";
import { CartService } from "../../../src/modules/cart/cart.service";
import { InventoryService } from "../../../src/modules/inventory/inventory.service";
import { OrderRepository } from "../../../src/modules/orders/orders.repository";
import { OrderService } from "../../../src/modules/orders/orders.service";

vi.mock("../../../src/common/utils/cache", () => ({
  getCacheJson: vi.fn().mockResolvedValue(null),
  setCacheJson: vi.fn().mockResolvedValue(true),
  invalidateCacheKeys: vi.fn().mockResolvedValue(true),
  invalidateCachePattern: vi.fn().mockResolvedValue(true),
}));

const now = new Date("2026-12-21T00:00:00.000Z");

const addressFixture = {
  type: "HOME",
  fullName: "Test Customer",
  phone: "+919876543210",
  addressLine1: "123 Main St",
  addressLine2: null,
  landmark: null,
  city: "Mumbai",
  state: "MH",
  country: "India",
  postalCode: "400001",
};

function makeOrderRecord(
  overrides: Partial<{
    id: string;
    userId: string;
    status: OrderStatusCode;
    paymentStatus: PaymentStatus;
    inventoryReserved: boolean;
  }> = {},
) {
  return {
    id: overrides.id ?? "ord-1",
    orderNumber: "ORD-20261221-ABCDEF",
    userId: overrides.userId ?? "user-1",
    idempotencyKey: null,
    status: overrides.status ?? ORDER_STATUS_CODES.PENDING,
    paymentStatus: overrides.paymentStatus ?? PaymentStatus.PENDING,
    subtotal: new Prisma.Decimal("200.00"),
    discountAmount: new Prisma.Decimal("0.00"),
    shippingAmount: new Prisma.Decimal("0.00"),
    totalAmount: new Prisma.Decimal("200.00"),
    currency: "INR",
    shippingAddress: addressFixture,
    billingAddress: null,
    notes: null,
    inventoryReserved: overrides.inventoryReserved ?? true,
    cancelledAt: null,
    cancellationReason: null,
    createdAt: now,
    updatedAt: now,
    items: [
      {
        id: "oi-1",
        orderId: overrides.id ?? "ord-1",
        productId: "prod-1",
        productName: "Product 1",
        productImage: "https://example.test/p1.png",
        sku: "SKU-1",
        unitPrice: new Prisma.Decimal("100.00"),
        quantity: 2,
        subtotal: new Prisma.Decimal("200.00"),
        createdAt: now,
      },
    ],
    statusHistory: [
      {
        id: "sh-1",
        orderId: overrides.id ?? "ord-1",
        previousStatus: null,
        newStatus: ORDER_STATUS_CODES.PENDING,
        actorType: OrderStatusActorType.CUSTOMER,
        changedBy: "user-1",
        reason: "Order created from cart",
        createdAt: now,
      },
    ],
    user: {
      id: "user-1",
      firstName: "Test",
      lastName: "Customer",
      email: "customer@example.test",
    },
  };
}

describe("OrderService", () => {
  let orderRepo: Record<string, ReturnType<typeof vi.fn>>;
  let cartService: Record<string, ReturnType<typeof vi.fn>>;
  let inventoryService: Record<string, ReturnType<typeof vi.fn>>;
  let service: OrderService;
  const mockTx = { __tx: true } as unknown as Prisma.TransactionClient;

  beforeEach(() => {
    vi.clearAllMocks();
    orderRepo = {
      runInTransaction: vi.fn((fn: (tx: Prisma.TransactionClient) => unknown) =>
        fn(mockTx),
      ),
      findUserAddress: vi.fn(),
      findByIdempotencyKey: vi.fn(),
      createOrder: vi.fn(),
      markInventoryReserved: vi.fn(),
      findById: vi.fn(),
      findByIdForUser: vi.fn(),
      findManyForUser: vi.fn(),
      findManyAdmin: vi.fn(),
      findStatusHistory: vi.fn(),
      updateStatusConditional: vi.fn().mockResolvedValue(1),
      createStatusHistory: vi.fn().mockResolvedValue({
        id: "sh-2",
        orderId: "ord-1",
        previousStatus: ORDER_STATUS_CODES.PENDING,
        newStatus: ORDER_STATUS_CODES.CONFIRMED,
        actorType: OrderStatusActorType.ADMIN,
        changedBy: "admin-1",
        reason: "Verified",
        createdAt: now,
      }),
      createAuditLog: vi.fn().mockResolvedValue({ id: "audit-1" }),
      updatePaymentStatus: vi.fn(),
    };
    cartService = {
      getCart: vi.fn(),
      clearCart: vi.fn().mockResolvedValue(undefined),
    };
    inventoryService = {
      reserveStock: vi.fn().mockResolvedValue({}),
      releaseReservedStock: vi.fn().mockResolvedValue({}),
    };
    service = new OrderService(
      orderRepo as unknown as OrderRepository,
      cartService as unknown as CartService,
      inventoryService as unknown as InventoryService,
    );
  });

  it("returns existing order on duplicate idempotencyKey without creating a new one", async () => {
    orderRepo.findByIdempotencyKey.mockResolvedValue(makeOrderRecord());

    const result = await service.createOrderFromCart("user-1", {
      shippingAddressId: "addr-1",
      idempotencyKey: "dup-key",
    });

    expect(result.id).toBe("ord-1");
    expect(orderRepo.createOrder).not.toHaveBeenCalled();
    expect(cartService.clearCart).not.toHaveBeenCalled();
  });

  it("rejects empty cart checkout", async () => {
    cartService.getCart.mockResolvedValue({
      id: "cart-1",
      items: [],
      totalItems: 0,
      subtotal: "0.00",
      totalAmount: "0.00",
    });

    await expect(
      service.createOrderFromCart("user-1", { shippingAddressId: "addr-1" }),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: ORDER_ERROR_MESSAGES.EMPTY_CART,
    });
  });

  it("creates order, reserves stock, clears cart, and invalidates caches", async () => {
    cartService.getCart.mockResolvedValue({
      id: "cart-1",
      items: [
        {
          id: "ci-1",
          productId: "prod-1",
          productName: "Product 1",
          slug: "product-1",
          sku: "SKU-1",
          imageUrl: "https://example.test/p1.png",
          unitPrice: "100.00",
          quantity: 2,
          subtotal: "200.00",
          availableStock: 10,
          availabilityStatus: "AVAILABLE",
          isPurchasable: true,
        },
      ],
      totalItems: 2,
      subtotal: "200.00",
      totalAmount: "200.00",
    });
    orderRepo.findUserAddress.mockResolvedValue(addressFixture);
    orderRepo.createOrder.mockResolvedValue(
      makeOrderRecord({ inventoryReserved: false }),
    );
    orderRepo.markInventoryReserved.mockResolvedValue(
      makeOrderRecord({ inventoryReserved: true }),
    );

    const order = await service.createOrderFromCart("user-1", {
      shippingAddressId: "addr-1",
    });

    expect(order.totalAmount).toBe("200.00");
    expect(order.status).toBe(ORDER_STATUS_CODES.PENDING);
    expect(order.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(inventoryService.reserveStock).toHaveBeenCalledWith(
      "prod-1",
      2,
      "ord-1",
    );
    expect(cartService.clearCart).toHaveBeenCalledWith("user-1");
    expect(cache.invalidateCacheKeys).toHaveBeenCalledWith(
      CACHE_KEYS.orders.detail("ord-1"),
    );
  });

  it("compensates reserved stock, marks order FAILED via changeStatus, and keeps cart if reservation fails", async () => {
    cartService.getCart.mockResolvedValue({
      id: "cart-1",
      items: [
        {
          id: "ci-1",
          productId: "prod-1",
          productName: "Product 1",
          slug: "product-1",
          sku: "SKU-1",
          imageUrl: null,
          unitPrice: "50.00",
          quantity: 1,
          subtotal: "50.00",
          availableStock: 10,
          availabilityStatus: "AVAILABLE",
          isPurchasable: true,
        },
        {
          id: "ci-2",
          productId: "prod-2",
          productName: "Product 2",
          slug: "product-2",
          sku: "SKU-2",
          imageUrl: null,
          unitPrice: "50.00",
          quantity: 5,
          subtotal: "250.00",
          availableStock: 10,
          availabilityStatus: "AVAILABLE",
          isPurchasable: true,
        },
      ],
      totalItems: 6,
      subtotal: "300.00",
      totalAmount: "300.00",
    });
    orderRepo.findUserAddress.mockResolvedValue(addressFixture);
    orderRepo.createOrder.mockResolvedValue(
      makeOrderRecord({ inventoryReserved: false }),
    );
    inventoryService.reserveStock
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Error("Insufficient stock"));
    orderRepo.updateStatusConditional.mockResolvedValue(1);
    orderRepo.findById.mockResolvedValue(
      makeOrderRecord({
        status: ORDER_STATUS_CODES.FAILED,
        inventoryReserved: false,
      }),
    );

    await expect(
      service.createOrderFromCart("user-1", { shippingAddressId: "addr-1" }),
    ).rejects.toThrow("Insufficient stock");

    expect(inventoryService.releaseReservedStock).toHaveBeenCalledWith(
      "prod-1",
      1,
      "ord-1",
    );
    expect(cartService.clearCart).not.toHaveBeenCalled();
    expect(orderRepo.updateStatusConditional).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: "ord-1",
        expectedStatus: ORDER_STATUS_CODES.PENDING,
        newStatus: ORDER_STATUS_CODES.FAILED,
        inventoryReserved: false,
      }),
      mockTx,
    );
    expect(orderRepo.createStatusHistory).toHaveBeenCalledWith(
      expect.objectContaining({
        actorType: ORDER_STATUS_ACTOR_TYPES.SYSTEM,
        newStatus: ORDER_STATUS_CODES.FAILED,
      }),
      mockTx,
    );
  });

  it("cancels eligible order and releases reserved inventory once", async () => {
    orderRepo.findByIdForUser.mockResolvedValue(
      makeOrderRecord({
        status: ORDER_STATUS_CODES.PENDING,
        inventoryReserved: true,
      }),
    );
    orderRepo.updateStatusConditional.mockResolvedValue(1);
    orderRepo.findById.mockResolvedValue(
      makeOrderRecord({
        status: ORDER_STATUS_CODES.CANCELLED,
        inventoryReserved: false,
      }),
    );

    const cancelled = await service.cancelMyOrder("user-1", "ord-1", {
      reason: "Changed mind",
    });

    expect(cancelled.status).toBe(ORDER_STATUS_CODES.CANCELLED);
    expect(inventoryService.releaseReservedStock).toHaveBeenCalledTimes(1);
    expect(inventoryService.releaseReservedStock).toHaveBeenCalledWith(
      "prod-1",
      2,
      "ord-1",
    );
    expect(orderRepo.createStatusHistory).toHaveBeenCalledWith(
      expect.objectContaining({
        actorType: ORDER_STATUS_ACTOR_TYPES.CUSTOMER,
        changedBy: "user-1",
      }),
      mockTx,
    );
    expect(orderRepo.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        entityType: "ORDER",
        entityId: "ord-1",
        action: "ORDER_CANCELLED",
        actorId: "user-1",
        oldValue: { status: "PENDING" },
        newValue: {
          status: "CANCELLED",
          reason: "Changed mind",
          actorType: "CUSTOMER",
        },
      }),
      mockTx,
    );
  });

  it("does not release inventory when concurrent cancellation loses with 409 conflict", async () => {
    orderRepo.findByIdForUser.mockResolvedValue(
      makeOrderRecord({
        status: ORDER_STATUS_CODES.PENDING,
        inventoryReserved: true,
      }),
    );
    orderRepo.updateStatusConditional.mockResolvedValue(0);
    orderRepo.findById.mockResolvedValue(
      makeOrderRecord({
        status: ORDER_STATUS_CODES.CANCELLED,
        inventoryReserved: false,
      }),
    );

    await expect(
      service.cancelMyOrder("user-1", "ord-1", { reason: "Race" }),
    ).rejects.toMatchObject({
      statusCode: 409,
      message: ORDER_ERROR_MESSAGES.STATUS_CONFLICT,
    });

    expect(inventoryService.releaseReservedStock).not.toHaveBeenCalled();
    expect(orderRepo.createStatusHistory).not.toHaveBeenCalled();
    expect(orderRepo.createAuditLog).not.toHaveBeenCalled();
  });

  it("rejects cancellation of DELIVERED or already CANCELLED orders", async () => {
    orderRepo.findByIdForUser.mockResolvedValueOnce(
      makeOrderRecord({ status: ORDER_STATUS_CODES.DELIVERED }),
    );
    await expect(
      service.cancelMyOrder("user-1", "ord-1", {}),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: ORDER_ERROR_MESSAGES.CANNOT_BE_CANCELLED,
    });

    orderRepo.findByIdForUser.mockResolvedValueOnce(
      makeOrderRecord({ status: ORDER_STATUS_CODES.CANCELLED }),
    );
    await expect(
      service.cancelMyOrder("user-1", "ord-1", {}),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: ORDER_ERROR_MESSAGES.ALREADY_CANCELLED,
    });
  });

  it("enforces valid status transitions and creates audit log on admin updates", async () => {
    orderRepo.findById.mockResolvedValueOnce(
      makeOrderRecord({ status: ORDER_STATUS_CODES.DELIVERED }),
    );
    await expect(
      service.updateOrderStatus(
        "ord-1",
        { status: ORDER_STATUS_CODES.PROCESSING },
        "admin-1",
      ),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: ORDER_ERROR_MESSAGES.TERMINAL_STATUS,
    });

    orderRepo.findById
      .mockResolvedValueOnce(
        makeOrderRecord({ status: ORDER_STATUS_CODES.PENDING }),
      )
      .mockResolvedValueOnce(
        makeOrderRecord({ status: ORDER_STATUS_CODES.CONFIRMED }),
      );
    orderRepo.updateStatusConditional.mockResolvedValueOnce(1);

    const updated = await service.updateOrderStatus(
      "ord-1",
      { status: ORDER_STATUS_CODES.CONFIRMED, reason: "Verified" },
      "admin-1",
    );
    expect(updated.status).toBe(ORDER_STATUS_CODES.CONFIRMED);
    expect(orderRepo.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        entityType: AUDIT_ENTITY_TYPES.ORDER,
        entityId: "ord-1",
        action: AUDIT_ACTIONS.ORDER_STATUS_UPDATED,
        actorId: "admin-1",
      }),
      mockTx,
    );
  });

  it("rejects customer trying to perform non-cancellation status change", async () => {
    await expect(
      service.changeStatus({
        orderId: "ord-1",
        expectedStatus: ORDER_STATUS_CODES.PENDING,
        newStatus: ORDER_STATUS_CODES.CONFIRMED,
        actorType: ORDER_STATUS_ACTOR_TYPES.CUSTOMER,
        actorId: "user-1",
      }),
    ).rejects.toMatchObject({
      statusCode: 403,
      message: ORDER_ERROR_MESSAGES.INVALID_STATUS_TRANSITION,
    });
    expect(orderRepo.updateStatusConditional).not.toHaveBeenCalled();
  });

  it("rejects invalid transition without touching DB", async () => {
    await expect(
      service.changeStatus({
        orderId: "ord-1",
        expectedStatus: ORDER_STATUS_CODES.PENDING,
        newStatus: ORDER_STATUS_CODES.DELIVERED,
        actorType: ORDER_STATUS_ACTOR_TYPES.SYSTEM,
      }),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: ORDER_ERROR_MESSAGES.INVALID_STATUS_TRANSITION,
    });
    expect(orderRepo.updateStatusConditional).not.toHaveBeenCalled();
  });

  it("supports WEBHOOK actor type and reuses caller transaction without opening a nested one", async () => {
    const outerTx = { __outerTx: true } as unknown as Prisma.TransactionClient;
    orderRepo.updateStatusConditional.mockResolvedValue(1);
    orderRepo.findById.mockResolvedValue(
      makeOrderRecord({ status: ORDER_STATUS_CODES.CONFIRMED }),
    );

    const updated = await service.changeStatus(
      {
        orderId: "ord-1",
        expectedStatus: ORDER_STATUS_CODES.PENDING,
        newStatus: ORDER_STATUS_CODES.CONFIRMED,
        actorType: ORDER_STATUS_ACTOR_TYPES.WEBHOOK,
        actorId: null,
        reason: "Payment captured webhook",
      },
      outerTx,
    );

    expect(updated.status).toBe(ORDER_STATUS_CODES.CONFIRMED);
    expect(orderRepo.runInTransaction).not.toHaveBeenCalled();
    expect(orderRepo.updateStatusConditional).toHaveBeenCalledWith(
      expect.anything(),
      outerTx,
    );
    expect(orderRepo.createStatusHistory).toHaveBeenCalledWith(
      expect.objectContaining({
        actorType: ORDER_STATUS_ACTOR_TYPES.WEBHOOK,
        changedBy: null,
      }),
      outerTx,
    );
    expect(cache.invalidateCacheKeys).not.toHaveBeenCalled();
  });

  it("returns 404 when order is missing during conditional update", async () => {
    orderRepo.updateStatusConditional.mockResolvedValue(0);
    orderRepo.findById.mockResolvedValue(null);

    await expect(
      service.changeStatus({
        orderId: "missing-ord",
        expectedStatus: ORDER_STATUS_CODES.PENDING,
        newStatus: ORDER_STATUS_CODES.CONFIRMED,
        actorType: ORDER_STATUS_ACTOR_TYPES.SYSTEM,
      }),
    ).rejects.toMatchObject({
      statusCode: 404,
      message: ORDER_ERROR_MESSAGES.NOT_FOUND,
    });
    expect(orderRepo.createStatusHistory).not.toHaveBeenCalled();
    expect(orderRepo.createAuditLog).not.toHaveBeenCalled();
  });

  it("allows exactly one of two simultaneous transitions from same expected status", async () => {
    let currentStatus: OrderStatusCode = ORDER_STATUS_CODES.PENDING;
    orderRepo.updateStatusConditional.mockImplementation(
      async ({
        expectedStatus,
        newStatus,
      }: {
        expectedStatus: OrderStatusCode;
        newStatus: OrderStatusCode;
      }) => {
        if (currentStatus !== expectedStatus) return 0;
        currentStatus = newStatus;
        return 1;
      },
    );
    orderRepo.findById.mockImplementation(async () =>
      makeOrderRecord({ status: currentStatus }),
    );

    const results = await Promise.allSettled([
      service.changeStatus({
        orderId: "ord-1",
        expectedStatus: ORDER_STATUS_CODES.PENDING,
        newStatus: ORDER_STATUS_CODES.CONFIRMED,
        actorType: ORDER_STATUS_ACTOR_TYPES.ADMIN,
        actorId: "admin-1",
      }),
      service.changeStatus({
        orderId: "ord-1",
        expectedStatus: ORDER_STATUS_CODES.PENDING,
        newStatus: ORDER_STATUS_CODES.CANCELLED,
        actorType: ORDER_STATUS_ACTOR_TYPES.ADMIN,
        actorId: "admin-2",
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toMatchObject({
      statusCode: 409,
      message: ORDER_ERROR_MESSAGES.STATUS_CONFLICT,
    });
    expect(orderRepo.createStatusHistory).toHaveBeenCalledTimes(1);
    expect(orderRepo.createAuditLog).toHaveBeenCalledTimes(1);
  });

  it("propagates history insert failure so the transaction rolls back", async () => {
    orderRepo.updateStatusConditional.mockResolvedValue(1);
    orderRepo.createStatusHistory.mockRejectedValue(
      new Error("History DB write failed"),
    );

    await expect(
      service.changeStatus({
        orderId: "ord-1",
        expectedStatus: ORDER_STATUS_CODES.PENDING,
        newStatus: ORDER_STATUS_CODES.CONFIRMED,
        actorType: ORDER_STATUS_ACTOR_TYPES.ADMIN,
        actorId: "admin-1",
      }),
    ).rejects.toThrow("History DB write failed");

    expect(orderRepo.runInTransaction).toHaveBeenCalledTimes(1);
    expect(orderRepo.createAuditLog).not.toHaveBeenCalled();
    expect(cache.invalidateCacheKeys).not.toHaveBeenCalled();
  });

  it("propagates audit insert failure so the transaction rolls back", async () => {
    orderRepo.updateStatusConditional.mockResolvedValue(1);
    orderRepo.createAuditLog.mockRejectedValue(
      new Error("Audit DB write failed"),
    );

    await expect(
      service.changeStatus({
        orderId: "ord-1",
        expectedStatus: ORDER_STATUS_CODES.PENDING,
        newStatus: ORDER_STATUS_CODES.CONFIRMED,
        actorType: ORDER_STATUS_ACTOR_TYPES.ADMIN,
        actorId: "admin-1",
      }),
    ).rejects.toThrow("Audit DB write failed");

    expect(orderRepo.runInTransaction).toHaveBeenCalledTimes(1);
    expect(cache.invalidateCacheKeys).not.toHaveBeenCalled();
  });

  it("returns paginated order history for owner and rejects non-owner", async () => {
    orderRepo.findByIdForUser.mockResolvedValueOnce(makeOrderRecord());
    orderRepo.findStatusHistory.mockResolvedValueOnce({
      data: [
        {
          id: "sh-1",
          orderId: "ord-1",
          previousStatus: null,
          newStatus: ORDER_STATUS_CODES.PENDING,
          actorType: OrderStatusActorType.CUSTOMER,
          changedBy: "user-1",
          reason: "Order created from cart",
          createdAt: now,
        },
      ],
      total: 1,
    });

    const history = await service.getMyOrderHistory("user-1", "ord-1", {
      page: 1,
      limit: 20,
      sortOrder: "asc",
    });
    expect(history.data).toHaveLength(1);
    expect(history.data[0]).toMatchObject({
      orderId: "ord-1",
      previousStatus: null,
      newStatus: ORDER_STATUS_CODES.PENDING,
      actorType: ORDER_STATUS_ACTOR_TYPES.CUSTOMER,
      actorId: "user-1",
    });

    orderRepo.findByIdForUser.mockResolvedValueOnce(null);
    await expect(
      service.getMyOrderHistory("other-user", "ord-1", {
        page: 1,
        limit: 20,
        sortOrder: "asc",
      }),
    ).rejects.toMatchObject({
      statusCode: 404,
      message: ORDER_ERROR_MESSAGES.NOT_FOUND,
    });
  });

  it("allows admin to retrieve order history for any customer", async () => {
    orderRepo.findById.mockResolvedValueOnce(makeOrderRecord());
    orderRepo.findStatusHistory.mockResolvedValueOnce({
      data: [
        {
          id: "sh-1",
          orderId: "ord-1",
          previousStatus: null,
          newStatus: ORDER_STATUS_CODES.PENDING,
          actorType: OrderStatusActorType.CUSTOMER,
          changedBy: "user-1",
          reason: "Order created from cart",
          createdAt: now,
        },
      ],
      total: 1,
    });

    const history = await service.getAdminOrderHistory(
      "ord-1",
      { page: 1, limit: 20, sortOrder: "asc" },
      "admin-1",
    );
    expect(history.data).toHaveLength(1);
    expect(history.pagination.total).toBe(1);
  });
});
