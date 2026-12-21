import {
  OrderStatus,
  PaymentStatus,
  Prisma,
  PrismaClient,
} from "../../../generated/prisma";
import { APP_CONSTANTS } from "../../common/constants";
import type { OrderAddressSnapshotDTO } from "./orders.dto";
import {
  orderDetailSelect,
  OrderDetailRecord,
  orderSummarySelect,
  OrderSummaryRecord,
} from "./orders.select";
import type {
  ListAdminOrdersInput,
  ListMyOrdersInput,
} from "./orders.validation";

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
    productName: string;
    productImage: string | null;
    sku: string | null;
    unitPrice: string;
    quantity: number;
    subtotal: string;
  }>;
}

export class OrderRepository {
  constructor(private readonly prisma: PrismaClient) {}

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

  createOrder(data: CreateOrderData): Promise<OrderDetailRecord> {
    return this.prisma.order.create({
      data: {
        orderNumber: data.orderNumber,
        userId: data.userId,
        idempotencyKey: data.idempotencyKey ?? null,
        status: OrderStatus.PENDING,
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
            productName: item.productName,
            productImage: item.productImage,
            sku: item.sku,
            unitPrice: new Prisma.Decimal(item.unitPrice),
            quantity: item.quantity,
            subtotal: new Prisma.Decimal(item.subtotal),
          })),
        },
        statusHistory: {
          create: {
            previousStatus: null,
            newStatus: OrderStatus.PENDING,
            changedBy: data.userId,
            reason: "Order created from cart",
          },
        },
      },
      select: orderDetailSelect,
    });
  }

  markInventoryReserved(orderId: string): Promise<OrderDetailRecord> {
    return this.prisma.order.update({
      where: { id: orderId },
      data: { inventoryReserved: true },
      select: orderDetailSelect,
    });
  }

  findById(orderId: string): Promise<OrderDetailRecord | null> {
    return this.prisma.order.findUnique({
      where: { id: orderId },
      select: orderDetailSelect,
    });
  }

  findByIdForUser(
    orderId: string,
    userId: string,
  ): Promise<OrderDetailRecord | null> {
    return this.prisma.order.findFirst({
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

  async updateStatus(params: {
    orderId: string;
    previousStatus: OrderStatus;
    newStatus: OrderStatus;
    changedBy: string | null;
    reason?: string;
    cancelledAt?: Date;
    cancellationReason?: string;
    inventoryReserved?: boolean;
  }): Promise<OrderDetailRecord> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id: params.orderId },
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
        select: orderDetailSelect,
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: params.orderId,
          previousStatus: params.previousStatus,
          newStatus: params.newStatus,
          changedBy: params.changedBy,
          reason: params.reason ?? null,
        },
      });

      const refreshed = await tx.order.findUnique({
        where: { id: updated.id },
        select: orderDetailSelect,
      });
      return refreshed ?? updated;
    });
  }

  updatePaymentStatus(
    orderId: string,
    paymentStatus: PaymentStatus,
  ): Promise<OrderDetailRecord> {
    return this.prisma.order.update({
      where: { id: orderId },
      data: { paymentStatus },
      select: orderDetailSelect,
    });
  }
}
