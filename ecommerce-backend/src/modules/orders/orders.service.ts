import { randomBytes } from "node:crypto";
import { PaymentStatus, Prisma } from "../../../generated/prisma";
import {
  APP_CONSTANTS,
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
  CACHE_KEYS,
  CACHE_TTL,
  ORDER_ERROR_MESSAGES,
  ORDER_STATUS_ACTOR_TYPES,
  ORDER_STATUS_CODES,
  TERMINAL_ORDER_STATUSES,
  type AuditAction,
  type OrderStatusActorTypeValue,
  type OrderStatusCode,
} from "../../common/constants";
import {
  badRequest,
  conflict,
  forbidden,
  notFoundError,
} from "../../common/errors/http-errors";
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
  OrderAuditLogListDTO,
  OrderDetailDTO,
  OrderListDTO,
  OrderStatusHistoryListDTO,
  toAdminOrderDetailDTO,
  toOrderDetailDTO,
  toOrderStatusHistoryDTO,
  toOrderSummaryDTO,
} from "./orders.dto";
import { OrderRepository } from "./orders.repository";
import type { OrderDetailRecord } from "./orders.select";
import type {
  CancelOrderInput,
  CreateOrderInput,
  ListAdminOrdersInput,
  ListMyOrdersInput,
  ListOrderAuditLogsInput,
  OrderHistoryQueryInput,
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

export interface ChangeOrderStatusParams {
  orderId: string;
  expectedStatus: OrderStatusCode;
  newStatus: OrderStatusCode;
  actorType: OrderStatusActorTypeValue;
  actorId?: string | null;
  reason?: string;
  cancelledAt?: Date;
  cancellationReason?: string;
  inventoryReserved?: boolean;
  auditAction?: AuditAction;
  auditOldValue?: Prisma.InputJsonValue | null;
  auditNewValue?: Prisma.InputJsonValue | null;
}

export class OrderService {
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly cartService: CartService,
    private readonly inventoryService: InventoryService,
  ) {}

  /**
   * Centralized, concurrency-safe order status transition method.
   * All status changes across Orders, Payments (WEBHOOK/SYSTEM), Shipping (SYSTEM),
   * and Admin must go through this function.
   */
  async changeStatus(
    params: ChangeOrderStatusParams,
    tx?: Prisma.TransactionClient,
  ): Promise<OrderDetailRecord> {
    const {
      orderId,
      expectedStatus,
      newStatus,
      actorType,
      actorId = null,
      reason,
      cancelledAt,
      cancellationReason,
      inventoryReserved,
    } = params;

    if (actorType === ORDER_STATUS_ACTOR_TYPES.CUSTOMER) {
      if (newStatus !== ORDER_STATUS_CODES.CANCELLED) {
        logger.warn(
          {
            event: "orders.status.transition_rejected",
            orderId,
            previousStatus: expectedStatus,
            newStatus,
            actorType,
            actorId,
            rejectionReason: "customer_not_allowed",
          },
          "Order status transition rejected",
        );
        throw forbidden(ORDER_ERROR_MESSAGES.INVALID_STATUS_TRANSITION);
      }
    }

    if (TERMINAL_ORDER_STATUSES.includes(expectedStatus)) {
      logger.warn(
        {
          event: "orders.status.transition_rejected",
          orderId,
          previousStatus: expectedStatus,
          newStatus,
          actorType,
          actorId,
          rejectionReason: "terminal_status",
        },
        "Order status transition rejected from terminal status",
      );
      throw badRequest(ORDER_ERROR_MESSAGES.TERMINAL_STATUS);
    }

    if (!canTransitionOrderStatus(expectedStatus, newStatus)) {
      logger.warn(
        {
          event: "orders.status.transition_rejected",
          orderId,
          previousStatus: expectedStatus,
          newStatus,
          actorType,
          actorId,
          rejectionReason: "invalid_transition",
        },
        "Order status transition rejected",
      );
      throw badRequest(ORDER_ERROR_MESSAGES.INVALID_STATUS_TRANSITION);
    }

    const execute = async (
      client: Prisma.TransactionClient,
    ): Promise<OrderDetailRecord> => {
      const updatedCount = await this.orderRepository.updateStatusConditional(
        {
          orderId,
          expectedStatus,
          newStatus,
          cancelledAt,
          cancellationReason,
          inventoryReserved,
        },
        client,
      );

      if (updatedCount === 0) {
        const existing = await this.orderRepository.findById(orderId, client);
        if (!existing) {
          throw notFoundError(ORDER_ERROR_MESSAGES.NOT_FOUND);
        }

        logger.warn(
          {
            event: "orders.status.conflict",
            orderId,
            expectedStatus,
            actualStatus: existing.status,
            newStatus,
            actorType,
            actorId,
          },
          "Concurrent order status update conflict",
        );
        throw conflict(ORDER_ERROR_MESSAGES.STATUS_CONFLICT);
      }

      await this.orderRepository.createStatusHistory(
        {
          orderId,
          previousStatus: expectedStatus,
          newStatus,
          actorType,
          changedBy: actorId,
          reason: reason ?? `Status changed to ${newStatus}`,
        },
        client,
      );

      const action =
        params.auditAction ??
        (newStatus === ORDER_STATUS_CODES.CANCELLED
          ? AUDIT_ACTIONS.ORDER_CANCELLED
          : newStatus === ORDER_STATUS_CODES.FAILED
            ? AUDIT_ACTIONS.ORDER_FAILED
            : AUDIT_ACTIONS.ORDER_STATUS_UPDATED);

      const oldValue: Prisma.InputJsonValue =
        params.auditOldValue ?? {
          status: expectedStatus,
        };
      const newValue: Prisma.InputJsonValue =
        params.auditNewValue ?? {
          status: newStatus,
          ...(reason ? { reason } : {}),
          actorType,
        };

      await this.orderRepository.createAuditLog(
        {
          entityType: AUDIT_ENTITY_TYPES.ORDER,
          entityId: orderId,
          action,
          actorId,
          oldValue,
          newValue,
        },
        client,
      );

      const refreshed = await this.orderRepository.findById(orderId, client);
      if (!refreshed) {
        throw notFoundError(ORDER_ERROR_MESSAGES.NOT_FOUND);
      }
      return refreshed;
    };

    const updated = tx
      ? await execute(tx)
      : await this.orderRepository.runInTransaction(execute);

    if (!tx) {
      await this.invalidateOrderCaches(updated.userId, updated.id);
    }

    logger.info(
      {
        event:
          actorType === ORDER_STATUS_ACTOR_TYPES.WEBHOOK
            ? "orders.status.webhook_updated"
            : actorType === ORDER_STATUS_ACTOR_TYPES.ADMIN
              ? "admin.order.action"
              : "orders.status.changed",
        orderId: updated.id,
        orderNumber: updated.orderNumber,
        previousStatus: expectedStatus,
        newStatus: updated.status,
        actorType,
        actorId,
      },
      "Order status changed",
    );

    return updated;
  }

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
      variantId: item.variantId ?? null,
      productName: item.productName,
      productImage: item.imageUrl,
      sku: item.sku,
      variantAttributes:
        item.variantAttributes.length > 0
          ? (item.variantAttributes as unknown as Prisma.InputJsonValue)
          : null,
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

    const order = await this.orderRepository.runInTransaction(async (tx) => {
      const created = await this.orderRepository.createOrder(
        {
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
        },
        tx,
      );

      await this.orderRepository.createAuditLog(
        {
          entityType: AUDIT_ENTITY_TYPES.ORDER,
          entityId: created.id,
          action: AUDIT_ACTIONS.ORDER_CREATED,
          actorId: userId,
          oldValue: null,
          newValue: {
            orderNumber: created.orderNumber,
            status: created.status,
            paymentStatus: created.paymentStatus,
            totalAmount: created.totalAmount.toFixed(2),
            currency: created.currency,
            itemCount: created.items.length,
            actorType: ORDER_STATUS_ACTOR_TYPES.CUSTOMER,
          },
        },
        tx,
      );

      return created;
    });

    // Reserve stock only for items tracked by Inventory; compensate on failure.
    const itemsToReserve = cart.items.filter(
      (item) => item.availableStock !== null,
    );
    const reservedItems: Array<{
      productId: string;
      variantId: string | null;
      quantity: number;
    }> = [];

    try {
      for (const item of itemsToReserve) {
        await this.inventoryService.reserveStock(
          item.productId,
          item.quantity,
          order.id,
          item.variantId,
        );
        reservedItems.push({
          productId: item.productId,
          variantId: item.variantId ?? null,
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
            reserved.variantId,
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

      await this.changeStatus({
        orderId: order.id,
        expectedStatus: ORDER_STATUS_CODES.PENDING,
        newStatus: ORDER_STATUS_CODES.FAILED,
        actorType: ORDER_STATUS_ACTOR_TYPES.SYSTEM,
        actorId: null,
        reason: "Checkout failed due to inventory reservation failure",
        inventoryReserved: false,
        auditAction: AUDIT_ACTIONS.ORDER_FAILED,
      });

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

  async getMyOrderHistory(
    userId: string,
    orderId: string,
    filters: OrderHistoryQueryInput,
  ): Promise<OrderStatusHistoryListDTO> {
    const order = await this.orderRepository.findByIdForUser(orderId, userId);
    if (!order) {
      throw notFoundError(ORDER_ERROR_MESSAGES.NOT_FOUND);
    }

    const page = filters.page ?? APP_CONSTANTS.ORDER_DEFAULT_PAGE;
    const limit = filters.limit ?? APP_CONSTANTS.ORDER_DEFAULT_LIMIT;
    const result = await this.orderRepository.findStatusHistory(
      orderId,
      filters,
    );

    logger.info(
      {
        event: "orders.history.retrieved",
        orderId,
        actorType: ORDER_STATUS_ACTOR_TYPES.CUSTOMER,
        actorId: userId,
        count: result.data.length,
      },
      "Order status history retrieved",
    );

    return {
      data: result.data.map(toOrderStatusHistoryDTO),
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };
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
      ORDER_STATUS_ACTOR_TYPES.CUSTOMER,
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

  async getAdminOrderHistory(
    orderId: string,
    filters: OrderHistoryQueryInput,
    adminId: string,
  ): Promise<OrderStatusHistoryListDTO> {
    const order = await this.orderRepository.findById(orderId);
    if (!order) {
      throw notFoundError(ORDER_ERROR_MESSAGES.NOT_FOUND);
    }

    const page = filters.page ?? APP_CONSTANTS.ORDER_DEFAULT_PAGE;
    const limit = filters.limit ?? APP_CONSTANTS.ORDER_DEFAULT_LIMIT;
    const result = await this.orderRepository.findStatusHistory(
      orderId,
      filters,
    );

    logger.info(
      {
        event: "orders.history.retrieved",
        orderId,
        actorType: ORDER_STATUS_ACTOR_TYPES.ADMIN,
        actorId: adminId,
        count: result.data.length,
      },
      "Order status history retrieved by admin",
    );

    return {
      data: result.data.map(toOrderStatusHistoryDTO),
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };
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

    if (input.status === ORDER_STATUS_CODES.CANCELLED) {
      const cancelled = await this.performCancellation(
        order,
        ORDER_STATUS_ACTOR_TYPES.ADMIN,
        adminId,
        input.reason ?? "Cancelled by admin",
      );
      return toAdminOrderDetailDTO(cancelled);
    }

    const updated = await this.changeStatus({
      orderId: order.id,
      expectedStatus: order.status as OrderStatusCode,
      newStatus: input.status,
      actorType: ORDER_STATUS_ACTOR_TYPES.ADMIN,
      actorId: adminId,
      reason: input.reason ?? `Status changed to ${input.status}`,
      auditAction: AUDIT_ACTIONS.ORDER_STATUS_UPDATED,
    });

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
      ORDER_STATUS_ACTOR_TYPES.ADMIN,
      adminId,
      input.reason ?? "Cancelled by admin",
    );
    return toAdminOrderDetailDTO(updated);
  }

  async listAdminOrderAuditLogs(
    filters: ListOrderAuditLogsInput,
  ): Promise<OrderAuditLogListDTO> {
    const page = filters.page ?? APP_CONSTANTS.ORDER_DEFAULT_PAGE;
    const limit = filters.limit ?? APP_CONSTANTS.ORDER_DEFAULT_LIMIT;
    const result = await this.orderRepository.findAuditLogs(filters);

    return {
      data: result.data.map((entry) => {
        const newObj =
          entry.newValue &&
          typeof entry.newValue === "object" &&
          !Array.isArray(entry.newValue)
            ? (entry.newValue as Record<string, unknown>)
            : null;
        return {
          id: entry.id,
          entityType: entry.entityType,
          entityId: entry.entityId,
          action: entry.action,
          actorId: entry.actorId,
          actorType:
            typeof newObj?.actorType === "string" ? newObj.actorType : null,
          oldValue: entry.oldValue,
          newValue: entry.newValue,
          createdAt: entry.createdAt,
        };
      }),
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };
  }

  // Internal hook for Payments module
  async syncPaymentStatus(
    orderId: string,
    paymentStatus: PaymentStatus,
    options: { paidAt?: Date; tx?: Prisma.TransactionClient } = {},
  ): Promise<OrderDetailDTO> {
    const order = await this.orderRepository.findById(orderId, options.tx);
    if (!order) {
      throw notFoundError(ORDER_ERROR_MESSAGES.NOT_FOUND);
    }

    const previousPaymentStatus = order.paymentStatus;
    const execute = async (client: Prisma.TransactionClient) => {
      const updatedOrder = await this.orderRepository.updatePaymentStatus(
        orderId,
        paymentStatus,
        options.paidAt,
        client,
      );

      if (previousPaymentStatus !== paymentStatus) {
        await this.orderRepository.createAuditLog(
          {
            entityType: AUDIT_ENTITY_TYPES.ORDER,
            entityId: orderId,
            action: AUDIT_ACTIONS.ORDER_PAYMENT_STATUS_CHANGED,
            actorId: null,
            oldValue: { paymentStatus: previousPaymentStatus },
            newValue: {
              paymentStatus,
              ...(options.paidAt
                ? { paidAt: options.paidAt.toISOString() }
                : {}),
            },
          },
          client,
        );
      }

      return updatedOrder;
    };

    const updated = options.tx
      ? await execute(options.tx)
      : await this.orderRepository.runInTransaction(execute);

    if (!options.tx) {
      await this.invalidateOrderCaches(order.userId, order.id);
    }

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
    actorType: OrderStatusActorTypeValue,
    actorId: string,
    reason: string,
  ): Promise<OrderDetailRecord> {
    const currentStatus = order.status as OrderStatusCode;
    if (currentStatus === ORDER_STATUS_CODES.CANCELLED) {
      throw badRequest(ORDER_ERROR_MESSAGES.ALREADY_CANCELLED);
    }
    if (!CANCELLABLE_ORDER_STATUSES.includes(currentStatus)) {
      throw badRequest(ORDER_ERROR_MESSAGES.CANNOT_BE_CANCELLED);
    }

    // Perform the conditional status transition BEFORE releasing inventory so that
    // a losing concurrent cancellation request cannot double-release reserved stock.
    const updated = await this.changeStatus({
      orderId: order.id,
      expectedStatus: currentStatus,
      newStatus: ORDER_STATUS_CODES.CANCELLED,
      actorType,
      actorId,
      reason,
      cancelledAt: new Date(),
      cancellationReason: reason,
      inventoryReserved: false,
      ...(actorType === ORDER_STATUS_ACTOR_TYPES.ADMIN
        ? { auditAction: AUDIT_ACTIONS.ORDER_CANCELLED }
        : {}),
    });

    if (order.inventoryReserved) {
      for (const item of order.items) {
        await this.inventoryService.releaseReservedStock(
          item.productId,
          item.quantity,
          order.id,
          item.variantId,
        );
      }
    }

    logger.info(
      {
        event: "orders.cancelled",
        orderId: order.id,
        orderNumber: order.orderNumber,
        userId: order.userId,
        actorType,
        actorId,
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
