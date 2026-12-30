import {
  OrderStatusActorType,
  PaymentStatus,
  Prisma,
  PrismaClient,
} from "../../../generated/prisma";
import {
  APP_CONSTANTS,
  ORDER_STATUS_CODES,
  type AuditAction,
  type AuditEntityType,
  type OrderStatusActorTypeValue,
  type OrderStatusCode,
} from "../../common/constants";
import type { OrderAddressSnapshotDTO } from "./orders.dto";
import {
  orderDetailSelect,
  OrderDetailRecord,
  orderStatusHistorySelect,
  OrderStatusHistoryRecord,
  orderSummarySelect,
  OrderSummaryRecord,
} from "./orders.select";
import type {
  ListAdminOrdersInput,
  ListMyOrdersInput,
  ListOrderAuditLogsInput,
  OrderHistoryQueryInput,
} from "./orders.validation";

export type OrderDbClient = PrismaClient | Prisma.TransactionClient;

export interface CreateOrderData {
  orderNumber: string;
  userId: string;
  idempotencyKey?: string;
  subtotal: string;
  discountAmount: string;
  shippingAmount: string;
  totalAmount: string;
  currency: string;
  shippingAddress: OrderAddressSnapshotDTO;
  billingAddress: OrderAddressSnapshotDTO | null;
  notes?: string;
  items: Array<{
    productId: string;
    variantId?: string | null;
    productName: string;
    productImage: string | null;
    sku: string | null;
    variantAttributes?: Prisma.InputJsonValue | null;
    unitPrice: string;
    quantity: number;
    subtotal: string;
  }>;
}

export interface CreateAuditLogData {
  entityType: AuditEntityType;
  entityId: string;
  action: AuditAction;
  actorId: string | null;
  oldValue: Prisma.InputJsonValue | null;
  newValue: Prisma.InputJsonValue | null;
}

export interface ConditionalStatusUpdateParams {
  orderId: string;
  expectedStatus: OrderStatusCode;
  newStatus: OrderStatusCode;
  cancelledAt?: Date;
  cancellationReason?: string;
  inventoryReserved?: boolean;
}

export interface CreateOrderStatusHistoryData {
  orderId: string;
  previousStatus: OrderStatusCode | null;
  newStatus: OrderStatusCode;
  actorType: OrderStatusActorTypeValue;
  changedBy: string | null;
  reason?: string;
}

export class OrderRepository {
  constructor(private readonly prisma: PrismaClient) {}

  runInTransaction<T>(
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction((tx) => operation(tx));
  }

  findUserAddress(
    addressId: string,
    userId: string,
  ): Promise<OrderAddressSnapshotDTO | null> {
    return this.prisma.address.findFirst({
      where: { id: addressId, userId },
      select: {
        type: true,
        fullName: true,
        phone: true,
        addressLine1: true,
        addressLine2: true,
        landmark: true,
        city: true,
        state: true,
        country: true,
        postalCode: true,
      },
    });
  }

  findByIdempotencyKey(
    userId: string,
    idempotencyKey: string,
  ): Promise<OrderDetailRecord | null> {
    return this.prisma.order.findUnique({
      where: {
        userId_idempotencyKey: {
          userId,
          idempotencyKey,
        },
      },
      select: orderDetailSelect,
    });
  }

  createOrder(
    data: CreateOrderData,
    client: OrderDbClient = this.prisma,
  ): Promise<OrderDetailRecord> {
    return client.order.create({
      data: {
        orderNumber: data.orderNumber,
        userId: data.userId,
        idempotencyKey: data.idempotencyKey ?? null,
        status: ORDER_STATUS_CODES.PENDING,
        paymentStatus: PaymentStatus.PENDING,
        subtotal: new Prisma.Decimal(data.subtotal),
        discountAmount: new Prisma.Decimal(data.discountAmount),
        shippingAmount: new Prisma.Decimal(data.shippingAmount),
        totalAmount: new Prisma.Decimal(data.totalAmount),
        currency: data.currency,
        shippingAddress: data.shippingAddress as unknown as Prisma.InputJsonValue,
        billingAddress:
          data.billingAddress === null
            ? Prisma.JsonNull
            : (data.billingAddress as unknown as Prisma.InputJsonValue),
        notes: data.notes ?? null,
        inventoryReserved: false,
        items: {
          create: data.items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId ?? null,
            productName: item.productName,
            productImage: item.productImage,
            sku: item.sku,
            variantAttributes:
              item.variantAttributes === undefined ||
              item.variantAttributes === null
                ? Prisma.JsonNull
                : item.variantAttributes,
            unitPrice: new Prisma.Decimal(item.unitPrice),
            quantity: item.quantity,
            subtotal: new Prisma.Decimal(item.subtotal),
          })),
        },
        statusHistory: {
          create: {
            previousStatus: null,
            newStatus: ORDER_STATUS_CODES.PENDING,
            actorType: OrderStatusActorType.CUSTOMER,
            changedBy: data.userId,
            reason: "Order created from cart",
          },
        },
      },
      select: orderDetailSelect,
    });
  }

  markInventoryReserved(
    orderId: string,
    client: OrderDbClient = this.prisma,
  ): Promise<OrderDetailRecord> {
    return client.order.update({
      where: { id: orderId },
      data: { inventoryReserved: true },
      select: orderDetailSelect,
    });
  }

  findById(
    orderId: string,
    client: OrderDbClient = this.prisma,
  ): Promise<OrderDetailRecord | null> {
    return client.order.findUnique({
      where: { id: orderId },
      select: orderDetailSelect,
    });
  }

  findByIdForUser(
    orderId: string,
    userId: string,
    client: OrderDbClient = this.prisma,
  ): Promise<OrderDetailRecord | null> {
    return client.order.findFirst({
      where: { id: orderId, userId },
      select: orderDetailSelect,
    });
  }

  async findManyForUser(
    userId: string,
    filters: ListMyOrdersInput,
  ): Promise<{ data: OrderSummaryRecord[]; total: number }> {
    const page = filters.page ?? APP_CONSTANTS.ORDER_DEFAULT_PAGE;
    const limit = filters.limit ?? APP_CONSTANTS.ORDER_DEFAULT_LIMIT;
    const where: Prisma.OrderWhereInput = {
      userId,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.paymentStatus ? { paymentStatus: filters.paymentStatus } : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: filters.sortOrder ?? "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: orderSummarySelect,
      }),
      this.prisma.order.count({ where }),
    ]);

    return { data, total };
  }

  async findManyAdmin(
    filters: ListAdminOrdersInput,
  ): Promise<{ data: OrderSummaryRecord[]; total: number }> {
    const page = filters.page ?? APP_CONSTANTS.ORDER_DEFAULT_PAGE;
    const limit = filters.limit ?? APP_CONSTANTS.ORDER_DEFAULT_LIMIT;
    const where: Prisma.OrderWhereInput = {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.paymentStatus ? { paymentStatus: filters.paymentStatus } : {}),
      ...(filters.startDate || filters.endDate
        ? {
            createdAt: {
              ...(filters.startDate ? { gte: filters.startDate } : {}),
              ...(filters.endDate ? { lte: filters.endDate } : {}),
            },
          }
        : {}),
      ...(filters.search
        ? {
            OR: [
              { orderNumber: { contains: filters.search } },
              { user: { email: { contains: filters.search } } },
              { user: { firstName: { contains: filters.search } } },
            ],
          }
        : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: filters.sortOrder ?? "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: orderSummarySelect,
      }),
      this.prisma.order.count({ where }),
    ]);

    return { data, total };
  }

  async findStatusHistory(
    orderId: string,
    filters: OrderHistoryQueryInput,
  ): Promise<{ data: OrderStatusHistoryRecord[]; total: number }> {
    const page = filters.page ?? APP_CONSTANTS.ORDER_DEFAULT_PAGE;
    const limit = filters.limit ?? APP_CONSTANTS.ORDER_DEFAULT_LIMIT;
    const where: Prisma.OrderStatusHistoryWhereInput = { orderId };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.orderStatusHistory.findMany({
        where,
        orderBy: [{ createdAt: filters.sortOrder ?? "asc" }, { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
        select: orderStatusHistorySelect,
      }),
      this.prisma.orderStatusHistory.count({ where }),
    ]);

    return { data, total };
  }

  async updateStatusConditional(
    params: ConditionalStatusUpdateParams,
    client: OrderDbClient = this.prisma,
  ): Promise<number> {
    const result = await client.order.updateMany({
      where: {
        id: params.orderId,
        status: params.expectedStatus,
      },
      data: {
        status: params.newStatus,
        ...(params.cancelledAt !== undefined
          ? { cancelledAt: params.cancelledAt }
          : {}),
        ...(params.cancellationReason !== undefined
          ? { cancellationReason: params.cancellationReason }
          : {}),
        ...(params.inventoryReserved !== undefined
          ? { inventoryReserved: params.inventoryReserved }
          : {}),
      },
    });
    return result.count;
  }

  createStatusHistory(
    data: CreateOrderStatusHistoryData,
    client: OrderDbClient = this.prisma,
  ): Promise<OrderStatusHistoryRecord> {
    return client.orderStatusHistory.create({
      data: {
        orderId: data.orderId,
        previousStatus: data.previousStatus,
        newStatus: data.newStatus,
        actorType: data.actorType,
        changedBy: data.changedBy,
        reason: data.reason ?? null,
      },
      select: orderStatusHistorySelect,
    });
  }

  // Append-only audit log: intentionally exposes create only (no update/delete).
  createAuditLog(
    data: CreateAuditLogData,
    client: OrderDbClient = this.prisma,
  ) {
    return client.auditLog.create({
      data: {
        entityType: data.entityType,
        entityId: data.entityId,
        action: data.action,
        actorId: data.actorId,
        oldValue:
          data.oldValue === null ? Prisma.JsonNull : data.oldValue,
        newValue:
          data.newValue === null ? Prisma.JsonNull : data.newValue,
      },
      select: { id: true },
    });
  }

  async findAuditLogs(filters: ListOrderAuditLogsInput) {
    const page = filters.page ?? APP_CONSTANTS.ORDER_DEFAULT_PAGE;
    const limit = filters.limit ?? APP_CONSTANTS.ORDER_DEFAULT_LIMIT;
    const where: Prisma.AuditLogWhereInput = {
      entityType: "ORDER",
      ...(filters.orderId ? { entityId: filters.orderId } : {}),
      ...(filters.action ? { action: filters.action } : {}),
      ...(filters.actorId ? { actorId: filters.actorId } : {}),
      ...(filters.startDate || filters.endDate
        ? {
            createdAt: {
              ...(filters.startDate ? { gte: filters.startDate } : {}),
              ...(filters.endDate ? { lte: filters.endDate } : {}),
            },
          }
        : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        orderBy: [{ createdAt: filters.sortOrder ?? "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { data, total };
  }

  updatePaymentStatus(
    orderId: string,
    paymentStatus: PaymentStatus,
    paidAt?: Date,
    client: OrderDbClient = this.prisma,
  ): Promise<OrderDetailRecord> {
    return client.order.update({
      where: { id: orderId },
      data: {
        paymentStatus,
        ...(paidAt !== undefined ? { paidAt } : {}),
      },
      select: orderDetailSelect,
    });
  }
}
