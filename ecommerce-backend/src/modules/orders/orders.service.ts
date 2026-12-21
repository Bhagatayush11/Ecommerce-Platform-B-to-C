import { randomBytes } from "node:crypto";
import { OrderStatus, PaymentStatus } from "../../../generated/prisma";
import {
  APP_CONSTANTS,
  CACHE_KEYS,
  CACHE_TTL,
  ORDER_ERROR_MESSAGES,
} from "../../common/constants";
import { badRequest, notFoundError } from "../../common/errors/http-errors";
import {
  getCacheJson,
  invalidateCacheKeys,
  invalidateCachePattern,
  setCacheJson,
} from "../../common/utils/cache";
import { logger } from "../../config/logger";
import {
  centsToDecimalString,
  decimalToCents,
} from "../cart/cart.dto";
import { CartService } from "../cart/cart.service";
import { InventoryService } from "../inventory/inventory.service";
import {
  AdminOrderDetailDTO,
  CANCELLABLE_ORDER_STATUSES,
  canTransitionOrderStatus,
  OrderDetailDTO,
  OrderListDTO,
  toAdminOrderDetailDTO,
  toOrderDetailDTO,
  toOrderSummaryDTO,
} from "./orders.dto";
import { OrderRepository } from "./orders.repository";
import type { OrderDetailRecord } from "./orders.select";
import type {
  CancelOrderInput,
  CreateOrderInput,
  ListAdminOrdersInput,
  ListMyOrdersInput,
  UpdateOrderStatusInput,
} from "./orders.validation";

function cacheHash(filters: object): string {
  return Buffer.from(JSON.stringify(filters)).toString("base64url");
}

function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `ORD-${datePart}-${suffix}`;
}

export class OrderService {
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly cartService: CartService,
    private readonly inventoryService: InventoryService,
  ) {}

  async createOrderFromCart(
    userId: string,
    input: CreateOrderInput,
  ): Promise<OrderDetailDTO> {
    if (input.idempotencyKey) {
      const existing = await this.orderRepository.findByIdempotencyKey(
        userId,
        input.idempotencyKey,
      );
      if (existing) {
        logger.info(
          {
            event: "orders.checkout.duplicate",
            userId,
            orderId: existing.id,
            orderNumber: existing.orderNumber,
          },
          "Duplicate checkout request detected",
        );
        return toOrderDetailDTO(existing);
      }
    }

    logger.info(
      { event: "orders.creation.initiated", userId },
      "Order creation initiated",
    );

    const cart = await this.cartService.getCart(userId);
    if (cart.items.length === 0) {
      throw badRequest(ORDER_ERROR_MESSAGES.EMPTY_CART);
    }

    const shippingAddress = await this.orderRepository.findUserAddress(
      input.shippingAddressId,
      userId,
    );
    if (!shippingAddress) {
      throw notFoundError(ORDER_ERROR_MESSAGES.SHIPPING_ADDRESS_NOT_FOUND);
    }

    let billingAddress = null;
    if (input.billingAddressId) {
      billingAddress = await this.orderRepository.findUserAddress(
        input.billingAddressId,
        userId,
      );
      if (!billingAddress) {
        throw notFoundError(ORDER_ERROR_MESSAGES.BILLING_ADDRESS_NOT_FOUND);
      }
    }

    for (const item of cart.items) {
      if (item.availabilityStatus === "UNAVAILABLE") {
        throw badRequest(ORDER_ERROR_MESSAGES.PRODUCT_UNAVAILABLE);
      }
      if (
        item.availabilityStatus === "OUT_OF_STOCK" ||
        item.availabilityStatus === "INSUFFICIENT_STOCK"
      ) {
        throw badRequest(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK);
      }
    }

    const orderItems = cart.items.map((item) => ({
      productId: item.productId,
      productName: item.productName,
      productImage: item.imageUrl,
      sku: item.sku,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      subtotal: item.subtotal,
    }));

    const subtotalCents = orderItems.reduce(
      (sum, item) => sum + decimalToCents(item.subtotal),
      0n,
    );
    const discountCents = 0n;
    const shippingCents = decimalToCents(
      APP_CONSTANTS.ORDER_DEFAULT_SHIPPING_AMOUNT,
    );
    const totalCents = subtotalCents - discountCents + shippingCents;

    const order = await this.orderRepository.createOrder({
      orderNumber: generateOrderNumber(),
      userId,
      idempotencyKey: input.idempotencyKey,
      subtotal: centsToDecimalString(subtotalCents),
      discountAmount: centsToDecimalString(discountCents),
      shippingAmount: centsToDecimalString(shippingCents),
      totalAmount: centsToDecimalString(totalCents),
      currency: APP_CONSTANTS.ORDER_CURRENCY,
      shippingAddress,
      billingAddress,
      notes: input.notes,
      items: orderItems,
    });

    // Reserve stock only for items tracked by Inventory; compensate on failure.
    const itemsToReserve = cart.items.filter(
      (item) => item.availableStock !== null,
    );
    const reservedItems: Array<{ productId: string; quantity: number }> = [];

    try {
      for (const item of itemsToReserve) {
        await this.inventoryService.reserveStock(
          item.productId,
          item.quantity,
          order.id,
        );
        reservedItems.push({
          productId: item.productId,
          quantity: item.quantity,
        });
      }
    } catch (error) {
      logger.warn(
        {
          event: "orders.inventory_reservation.failed",
          userId,
          orderId: order.id,
          orderNumber: order.orderNumber,
          reservedCount: reservedItems.length,
        },
        "Inventory reservation failed",
      );

      for (const reserved of reservedItems) {
        try {
          await this.inventoryService.releaseReservedStock(
            reserved.productId,
            reserved.quantity,
            order.id,
          );
        } catch (releaseError) {
          logger.error(
            {
              event: "orders.inventory_compensation.failed",
              orderId: order.id,
              productId: reserved.productId,
              errorName:
                releaseError instanceof Error
                  ? releaseError.name
                  : "UnknownError",
            },
            "Failed to release reserved inventory during checkout compensation",
          );
        }
      }

      await this.orderRepository.updateStatus({
        orderId: order.id,
        previousStatus: OrderStatus.PENDING,
        newStatus: OrderStatus.FAILED,
        changedBy: null,
        reason: "Checkout failed due to inventory reservation failure",
        inventoryReserved: false,
      });
      await this.invalidateOrderCaches(userId, order.id);

      throw error;
    }

    const finalOrder =
      reservedItems.length > 0
        ? await this.orderRepository.markInventoryReserved(order.id)
        : order;

    await this.cartService.clearCart(userId);
    await this.invalidateOrderCaches(userId, finalOrder.id);

    logger.info(
      {
        event: "orders.created",
        userId,
        orderId: finalOrder.id,
        orderNumber: finalOrder.orderNumber,
        status: finalOrder.status,
        paymentStatus: finalOrder.paymentStatus,
        itemCount: finalOrder.items.length,
      },
      "Order created successfully",
    );

    return toOrderDetailDTO(finalOrder);
  }

  async listMyOrders(
    userId: string,
    filters: ListMyOrdersInput,
  ): Promise<OrderListDTO> {
    const cacheKey = CACHE_KEYS.orders.userList(userId, cacheHash(filters));
    const cached = await getCacheJson<OrderListDTO>(cacheKey);
    if (cached) {
      return cached;
    }

    const page = filters.page ?? APP_CONSTANTS.ORDER_DEFAULT_PAGE;
    const limit = filters.limit ?? APP_CONSTANTS.ORDER_DEFAULT_LIMIT;
    const result = await this.orderRepository.findManyForUser(userId, filters);
    const response: OrderListDTO = {
      data: result.data.map(toOrderSummaryDTO),
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };

    await setCacheJson(cacheKey, response, CACHE_TTL.ORDERS);
    return response;
  }

  async getMyOrderById(
    userId: string,
    orderId: string,
  ): Promise<OrderDetailDTO> {
    const order = await this.orderRepository.findByIdForUser(orderId, userId);
    if (!order) {
      throw notFoundError(ORDER_ERROR_MESSAGES.NOT_FOUND);
    }
    return toOrderDetailDTO(order);
  }

  async cancelMyOrder(
    userId: string,
    orderId: string,
    input: CancelOrderInput,
  ): Promise<OrderDetailDTO> {
    logger.info(
      { event: "orders.cancellation.requested", userId, orderId },
      "Order cancellation requested",
    );

    const order = await this.orderRepository.findByIdForUser(orderId, userId);
    if (!order) {
      throw notFoundError(ORDER_ERROR_MESSAGES.NOT_FOUND);
    }

    const updated = await this.performCancellation(
      order,
      userId,
      input.reason ?? "Cancelled by customer",
    );
    return toOrderDetailDTO(updated);
  }

  async listAllOrders(filters: ListAdminOrdersInput): Promise<OrderListDTO> {
    const cacheKey = CACHE_KEYS.orders.adminList(cacheHash(filters));
    const cached = await getCacheJson<OrderListDTO>(cacheKey);
    if (cached) {
      return cached;
    }

    const page = filters.page ?? APP_CONSTANTS.ORDER_DEFAULT_PAGE;
    const limit = filters.limit ?? APP_CONSTANTS.ORDER_DEFAULT_LIMIT;
    const result = await this.orderRepository.findManyAdmin(filters);
    const response: OrderListDTO = {
      data: result.data.map(toOrderSummaryDTO),
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };

    await setCacheJson(cacheKey, response, CACHE_TTL.ORDERS);
    return response;
  }

  async getAdminOrderById(orderId: string): Promise<AdminOrderDetailDTO> {
    const order = await this.orderRepository.findById(orderId);
    if (!order) {
      throw notFoundError(ORDER_ERROR_MESSAGES.NOT_FOUND);
    }
    return toAdminOrderDetailDTO(order);
  }

  async updateOrderStatus(
    orderId: string,
    input: UpdateOrderStatusInput,
    adminId: string,
  ): Promise<AdminOrderDetailDTO> {
    const order = await this.orderRepository.findById(orderId);
    if (!order) {
      throw notFoundError(ORDER_ERROR_MESSAGES.NOT_FOUND);
    }

    if (input.status === OrderStatus.CANCELLED) {
      const cancelled = await this.performCancellation(
        order,
        adminId,
        input.reason ?? "Cancelled by admin",
      );
      return toAdminOrderDetailDTO(cancelled);
    }

    if (!canTransitionOrderStatus(order.status, input.status)) {
      throw badRequest(ORDER_ERROR_MESSAGES.INVALID_STATUS_TRANSITION);
    }

    const updated = await this.orderRepository.updateStatus({
      orderId: order.id,
      previousStatus: order.status,
      newStatus: input.status,
      changedBy: adminId,
      reason: input.reason ?? `Status changed to ${input.status}`,
    });

    await this.invalidateOrderCaches(order.userId, order.id);

    logger.info(
      {
        event: "orders.status.updated",
        orderId: order.id,
        orderNumber: order.orderNumber,
        adminId,
        previousStatus: order.status,
        status: updated.status,
      },
      "Order status updated",
    );

    return toAdminOrderDetailDTO(updated);
  }

  async cancelOrderAsAdmin(
    orderId: string,
    input: CancelOrderInput,
    adminId: string,
  ): Promise<AdminOrderDetailDTO> {
    const order = await this.orderRepository.findById(orderId);
    if (!order) {
      throw notFoundError(ORDER_ERROR_MESSAGES.NOT_FOUND);
    }

    const updated = await this.performCancellation(
      order,
      adminId,
      input.reason ?? "Cancelled by admin",
    );
    return toAdminOrderDetailDTO(updated);
  }

  // Internal hook for future Payments module
  async syncPaymentStatus(
    orderId: string,
    paymentStatus: PaymentStatus,
  ): Promise<OrderDetailDTO> {
    const order = await this.orderRepository.findById(orderId);
    if (!order) {
      throw notFoundError(ORDER_ERROR_MESSAGES.NOT_FOUND);
    }

    const updated = await this.orderRepository.updatePaymentStatus(
      orderId,
      paymentStatus,
    );
    await this.invalidateOrderCaches(order.userId, order.id);

    logger.info(
      {
        event: "orders.payment_status.synced",
        orderId: order.id,
        orderNumber: order.orderNumber,
        paymentStatus,
      },
      "Payment status synchronized",
    );

    return toOrderDetailDTO(updated);
  }

  // Internal hook for future Shipping module
  async getOrderForShipping(orderId: string): Promise<OrderDetailDTO> {
    const order = await this.orderRepository.findById(orderId);
    if (!order) {
      throw notFoundError(ORDER_ERROR_MESSAGES.NOT_FOUND);
    }
    return toOrderDetailDTO(order);
  }

  private async performCancellation(
    order: OrderDetailRecord,
    changedBy: string,
    reason: string,
  ): Promise<OrderDetailRecord> {
    if (order.status === OrderStatus.CANCELLED) {
      throw badRequest(ORDER_ERROR_MESSAGES.ALREADY_CANCELLED);
    }
    if (!CANCELLABLE_ORDER_STATUSES.includes(order.status)) {
      throw badRequest(ORDER_ERROR_MESSAGES.CANNOT_BE_CANCELLED);
    }

    if (order.inventoryReserved) {
      for (const item of order.items) {
        await this.inventoryService.releaseReservedStock(
          item.productId,
          item.quantity,
          order.id,
        );
      }
    }

    const updated = await this.orderRepository.updateStatus({
      orderId: order.id,
      previousStatus: order.status,
      newStatus: OrderStatus.CANCELLED,
      changedBy,
      reason,
      cancelledAt: new Date(),
      cancellationReason: reason,
      inventoryReserved: false,
    });

    await this.invalidateOrderCaches(order.userId, order.id);

    logger.info(
      {
        event: "orders.cancelled",
        orderId: order.id,
        orderNumber: order.orderNumber,
        userId: order.userId,
        changedBy,
        releasedInventory: order.inventoryReserved,
      },
      "Order cancelled successfully",
    );

    return updated;
  }

  private async invalidateOrderCaches(
    userId: string,
    orderId: string,
  ): Promise<void> {
    await invalidateCacheKeys(CACHE_KEYS.orders.detail(orderId));
    await invalidateCachePattern(CACHE_KEYS.orders.userListPattern(userId));
    await invalidateCachePattern(CACHE_KEYS.orders.adminListPattern);
  }
}
