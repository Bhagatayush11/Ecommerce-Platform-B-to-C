import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrderStatus, PaymentStatus, Prisma } from "../../../generated/prisma";
import {
  CACHE_KEYS,
  ORDER_ERROR_MESSAGES,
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

function makeOrderRecord(overrides: Partial<{
  id: string;
  userId: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  inventoryReserved: boolean;
}> = {}) {
  return {
    id: overrides.id ?? "ord-1",
    orderNumber: "ORD-20261221-ABCDEF",
    userId: overrides.userId ?? "user-1",
    status: overrides.status ?? OrderStatus.PENDING,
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
        newStatus: OrderStatus.PENDING,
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

  beforeEach(() => {
    vi.clearAllMocks();
    orderRepo = {
      findUserAddress: vi.fn(),
      findByIdempotencyKey: vi.fn(),
      createOrder: vi.fn(),
      markInventoryReserved: vi.fn(),
      findById: vi.fn(),
      findByIdForUser: vi.fn(),
      findManyForUser: vi.fn(),
      findManyAdmin: vi.fn(),
      updateStatus: vi.fn(),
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
    expect(order.status).toBe(OrderStatus.PENDING);
    expect(order.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(inventoryService.reserveStock).toHaveBeenCalledWith("prod-1", 2, "ord-1");
    expect(cartService.clearCart).toHaveBeenCalledWith("user-1");
    expect(cache.invalidateCacheKeys).toHaveBeenCalledWith(
      CACHE_KEYS.orders.detail("ord-1"),
    );
  });

  it("compensates reserved stock, marks order FAILED, and keeps cart if reservation fails", async () => {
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
    orderRepo.updateStatus.mockResolvedValue(
      makeOrderRecord({ status: OrderStatus.FAILED, inventoryReserved: false }),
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
    expect(orderRepo.updateStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        newStatus: OrderStatus.FAILED,
        inventoryReserved: false,
      }),
    );
  });

  it("cancels eligible order and releases reserved inventory once", async () => {
    orderRepo.findByIdForUser.mockResolvedValue(
      makeOrderRecord({ status: OrderStatus.PENDING, inventoryReserved: true }),
    );
    orderRepo.updateStatus.mockResolvedValue(
      makeOrderRecord({ status: OrderStatus.CANCELLED, inventoryReserved: false }),
    );

    const cancelled = await service.cancelMyOrder("user-1", "ord-1", {
      reason: "Changed mind",
    });

    expect(cancelled.status).toBe(OrderStatus.CANCELLED);
    expect(inventoryService.releaseReservedStock).toHaveBeenCalledTimes(1);
    expect(inventoryService.releaseReservedStock).toHaveBeenCalledWith(
      "prod-1",
      2,
      "ord-1",
    );
  });

  it("rejects cancellation of DELIVERED or already CANCELLED orders", async () => {
    orderRepo.findByIdForUser.mockResolvedValueOnce(
      makeOrderRecord({ status: OrderStatus.DELIVERED }),
    );
    await expect(
      service.cancelMyOrder("user-1", "ord-1", {}),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: ORDER_ERROR_MESSAGES.CANNOT_BE_CANCELLED,
    });

    orderRepo.findByIdForUser.mockResolvedValueOnce(
      makeOrderRecord({ status: OrderStatus.CANCELLED }),
    );
    await expect(
      service.cancelMyOrder("user-1", "ord-1", {}),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: ORDER_ERROR_MESSAGES.ALREADY_CANCELLED,
    });
  });

  it("enforces valid status transitions on admin updates", async () => {
    orderRepo.findById.mockResolvedValueOnce(
      makeOrderRecord({ status: OrderStatus.DELIVERED }),
    );
    await expect(
      service.updateOrderStatus(
        "ord-1",
        { status: OrderStatus.PROCESSING },
        "admin-1",
      ),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: ORDER_ERROR_MESSAGES.INVALID_STATUS_TRANSITION,
    });

    orderRepo.findById.mockResolvedValueOnce(
      makeOrderRecord({ status: OrderStatus.PENDING }),
    );
    orderRepo.updateStatus.mockResolvedValueOnce(
      makeOrderRecord({ status: OrderStatus.CONFIRMED }),
    );
    const updated = await service.updateOrderStatus(
      "ord-1",
      { status: OrderStatus.CONFIRMED },
      "admin-1",
    );
    expect(updated.status).toBe(OrderStatus.CONFIRMED);
  });
});
