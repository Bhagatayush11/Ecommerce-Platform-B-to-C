import { describe, expect, it } from "vitest";
import { PaymentStatus } from "../../../generated/prisma";
import { ORDER_STATUS_CODES } from "../../../src/common/constants";
import {
  cancelOrderSchema,
  createOrderSchema,
  listAdminOrdersSchema,
  listMyOrdersSchema,
  orderHistoryQuerySchema,
  orderParamsSchema,
  updateOrderStatusSchema,
} from "../../../src/modules/orders/orders.validation";

describe("Orders validation schemas", () => {
  it("validates orderId route params", () => {
    expect(orderParamsSchema.safeParse({ orderId: "ord-1" }).success).toBe(true);
    expect(orderParamsSchema.safeParse({ orderId: "" }).success).toBe(false);
    expect(orderParamsSchema.safeParse({ orderId: "a".repeat(31) }).success).toBe(false);
  });

  it("validates createOrderSchema strictly and rejects client totals/prices/userId", () => {
    expect(
      createOrderSchema.safeParse({
        shippingAddressId: "addr-1",
        notes: "Leave at gate",
        idempotencyKey: "key-123",
      }).success,
    ).toBe(true);
    expect(
      createOrderSchema.safeParse({
        shippingAddressId: "addr-1",
        totalAmount: "0.01",
      }).success,
    ).toBe(false);
    expect(
      createOrderSchema.safeParse({
        shippingAddressId: "addr-1",
        userId: "other-user",
      }).success,
    ).toBe(false);
  });

  it("validates listMyOrdersSchema and listAdminOrdersSchema filters", () => {
    expect(
      listMyOrdersSchema.safeParse({
        page: "1",
        limit: "10",
        status: ORDER_STATUS_CODES.PENDING,
        paymentStatus: PaymentStatus.PENDING,
      }).success,
    ).toBe(true);
    expect(listMyOrdersSchema.safeParse({ limit: 101 }).success).toBe(false);
    expect(
      listAdminOrdersSchema.safeParse({
        startDate: "2026-02-01T00:00:00.000Z",
        endDate: "2026-01-01T00:00:00.000Z",
      }).success,
    ).toBe(false);
  });

  it("validates cancelOrderSchema, updateOrderStatusSchema, and orderHistoryQuerySchema", () => {
    expect(cancelOrderSchema.safeParse({}).success).toBe(true);
    expect(cancelOrderSchema.safeParse({ reason: "Changed mind" }).success).toBe(true);
    expect(
      updateOrderStatusSchema.safeParse({ status: ORDER_STATUS_CODES.CONFIRMED }).success,
    ).toBe(true);
    expect(
      updateOrderStatusSchema.safeParse({ status: "UNKNOWN_STATUS" }).success,
    ).toBe(false);
    expect(
      orderHistoryQuerySchema.safeParse({ page: "1", limit: "20", sortOrder: "desc" }).success,
    ).toBe(true);
    expect(
      orderHistoryQuerySchema.safeParse({ sortOrder: "invalid" }).success,
    ).toBe(false);
  });
});
