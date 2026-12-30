import {
  InventoryTransactionType,
  Prisma,
  PrismaClient,
} from "../../../generated/prisma";
import { APP_CONSTANTS } from "../../common/constants";
import type {
  InventoryProductSummaryDTO,
  InventoryRecordWithProduct,
  InventoryTransactionRecord,
} from "./inventory.dto";
import type {
  ListInventoryInput,
  ListInventoryTransactionsInput,
  LowStockInventoryInput,
} from "./inventory.validation";

export class InventoryNotFoundError extends Error {
  constructor() {
    super("Inventory record not found.");
    this.name = "InventoryNotFoundError";
  }
}

export class InsufficientStockError extends Error {
  constructor() {
    super("There is not enough stock available.");
    this.name = "InsufficientStockError";
  }
}

export class InsufficientReservedStockError extends Error {
  constructor() {
    super("There is not enough reserved stock to release.");
    this.name = "InsufficientReservedStockError";
  }
}

export class NegativeStockError extends Error {
  constructor() {
    super("Stock cannot become negative.");
    this.name = "NegativeStockError";
  }
}

export interface InventoryMutationResult {
  inventory: InventoryRecordWithProduct;
  transaction: InventoryTransactionRecord;
  previousAvailableStock: number;
  newAvailableStock: number;
}

interface LockedInventoryRow {
  id: string;
  product_id: string;
  total_stock: number;
  reserved_stock: number;
  available_stock: number;
  low_stock_threshold: number;
}

const inventoryWithProductSelect = {
  id: true,
  productId: true,
  variantId: true,
  totalStock: true,
  reservedStock: true,
  availableStock: true,
  lowStockThreshold: true,
  createdAt: true,
  updatedAt: true,
  product: {
    select: {
      id: true,
      name: true,
      sku: true,
      status: true,
    },
  },
  variant: {
    select: {
      id: true,
      sku: true,
      status: true,
      attributes: {
        orderBy: [{ attribute: { name: "asc" } }],
        select: {
          attributeValue: {
            select: {
              value: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.InventorySelect;

const transactionSelect = {
  id: true,
  productId: true,
  variantId: true,
  type: true,
  quantity: true,
  previousStock: true,
  newStock: true,
  reason: true,
  adminId: true,
  createdAt: true,
  product: {
    select: {
      id: true,
      name: true,
      sku: true,
    },
  },
  variant: {
    select: {
      id: true,
      sku: true,
    },
  },
  admin: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
    },
  },
} satisfies Prisma.InventoryTransactionSelect;

export class InventoryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findProductById(
    productId: string,
  ): Promise<InventoryProductSummaryDTO | null> {
    return this.prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        name: true,
        sku: true,
        status: true,
      },
    });
  }

  findVariantById(
    variantId: string,
  ): Promise<{ id: string; productId: string; sku: string; status: string } | null> {
    return this.prisma.productVariant.findUnique({
      where: { id: variantId },
      select: {
        id: true,
        productId: true,
        sku: true,
        status: true,
      },
    });
  }

  async findByProductId(
    productId: string,
    recentLimit = APP_CONSTANTS.INVENTORY_RECENT_TRANSACTIONS_LIMIT,
  ): Promise<{
    inventory: InventoryRecordWithProduct;
    recentTransactions: InventoryTransactionRecord[];
  } | null> {
    const [inventory, recentTransactions] = await this.prisma.$transaction([
      this.prisma.inventory.findFirst({
        where: { productId, variantId: null },
        select: inventoryWithProductSelect,
      }),
      this.prisma.inventoryTransaction.findMany({
        where: { productId, variantId: null },
        orderBy: { createdAt: "desc" },
        take: recentLimit,
        select: transactionSelect,
      }),
    ]);

    if (!inventory) {
      return null;
    }

    return { inventory, recentTransactions };
  }

  async findByVariantId(
    variantId: string,
    recentLimit = APP_CONSTANTS.INVENTORY_RECENT_TRANSACTIONS_LIMIT,
  ): Promise<{
    inventory: InventoryRecordWithProduct;
    recentTransactions: InventoryTransactionRecord[];
  } | null> {
    const [inventory, recentTransactions] = await this.prisma.$transaction([
      this.prisma.inventory.findUnique({
        where: { variantId },
        select: inventoryWithProductSelect,
      }),
      this.prisma.inventoryTransaction.findMany({
        where: { variantId },
        orderBy: { createdAt: "desc" },
        take: recentLimit,
        select: transactionSelect,
      }),
    ]);

    if (!inventory) {
      return null;
    }

    return { inventory, recentTransactions };
  }

  async findMany(
    filters: ListInventoryInput,
  ): Promise<{ data: InventoryRecordWithProduct[]; total: number }> {
    if (filters.lowStock === true) {
      return this.findWithRawLowStockFilter(filters);
    }

    const page = filters.page ?? APP_CONSTANTS.INVENTORY_DEFAULT_PAGE;
    const limit = filters.limit ?? APP_CONSTANTS.INVENTORY_DEFAULT_LIMIT;
    const sortBy = filters.sortBy ?? "updatedAt";
    const sortOrder = filters.sortOrder ?? "desc";
    const where: Prisma.InventoryWhereInput = {};

    if (filters.outOfStock === true) {
      where.availableStock = 0;
    } else if (filters.outOfStock === false) {
      where.availableStock = { gt: 0 };
    }

    if (filters.search) {
      where.OR = [
        { productId: { contains: filters.search } },
        { product: { name: { contains: filters.search } } },
        { product: { sku: { contains: filters.search } } },
      ];
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.inventory.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
        select: inventoryWithProductSelect,
      }),
      this.prisma.inventory.count({ where }),
    ]);

    return { data, total };
  }

  async findLowStock(
    filters: LowStockInventoryInput,
  ): Promise<{ data: InventoryRecordWithProduct[]; total: number }> {
    return this.findWithRawLowStockFilter({
      page: filters.page ?? APP_CONSTANTS.INVENTORY_DEFAULT_PAGE,
      limit: filters.limit ?? APP_CONSTANTS.INVENTORY_DEFAULT_LIMIT,
      search: filters.search,
      lowStock: true,
      outOfStock: undefined,
      sortBy: "availableStock",
      sortOrder: "asc",
    });
  }

  private async findWithRawLowStockFilter(
    filters: ListInventoryInput,
  ): Promise<{ data: InventoryRecordWithProduct[]; total: number }> {
    const page = filters.page ?? APP_CONSTANTS.INVENTORY_DEFAULT_PAGE;
    const limit = filters.limit ?? APP_CONSTANTS.INVENTORY_DEFAULT_LIMIT;
    const offset = (page - 1) * limit;

    const conditions: Prisma.Sql[] = [
      Prisma.sql`i.available_stock <= i.low_stock_threshold`,
    ];

    if (filters.outOfStock === true) {
      conditions.push(Prisma.sql`i.available_stock = 0`);
    } else if (filters.outOfStock === false) {
      conditions.push(Prisma.sql`i.available_stock > 0`);
    }

    if (filters.search) {
      const pattern = `%${filters.search}%`;
      conditions.push(
        Prisma.sql`(i.product_id LIKE ${pattern} OR p.name LIKE ${pattern} OR p.sku LIKE ${pattern})`,
      );
    }

    const whereSql = Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`;

    const sortColumnMap = {
      availableStock: Prisma.sql`i.available_stock`,
      totalStock: Prisma.sql`i.total_stock`,
      reservedStock: Prisma.sql`i.reserved_stock`,
      updatedAt: Prisma.sql`i.updated_at`,
    } as const;
    const sortColumn = sortColumnMap[filters.sortBy ?? "updatedAt"];
    const sortDirection =
      filters.sortOrder === "asc" ? Prisma.sql`ASC` : Prisma.sql`DESC`;

    const [rows, countRows] = await this.prisma.$transaction([
      this.prisma.$queryRaw<
        Array<{
          id: string;
          productId: string;
          totalStock: number;
          reservedStock: number;
          availableStock: number;
          lowStockThreshold: number;
          createdAt: Date;
          updatedAt: Date;
          productName: string;
          productSku: string;
          productStatus: string;
        }>
      >(Prisma.sql`
        SELECT
          i.id AS id,
          i.product_id AS productId,
          i.total_stock AS totalStock,
          i.reserved_stock AS reservedStock,
          i.available_stock AS availableStock,
          i.low_stock_threshold AS lowStockThreshold,
          i.created_at AS createdAt,
          i.updated_at AS updatedAt,
          p.name AS productName,
          p.sku AS productSku,
          p.status AS productStatus
        FROM inventory i
        INNER JOIN products p ON p.id = i.product_id
        ${whereSql}
        ORDER BY ${sortColumn} ${sortDirection}
        LIMIT ${limit} OFFSET ${offset}
      `),
      this.prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
        SELECT COUNT(*) AS total
        FROM inventory i
        INNER JOIN products p ON p.id = i.product_id
        ${whereSql}
      `),
    ]);

    const data: InventoryRecordWithProduct[] = rows.map((row) => ({
      id: row.id,
      productId: row.productId,
      variantId: null,
      totalStock: Number(row.totalStock),
      reservedStock: Number(row.reservedStock),
      availableStock: Number(row.availableStock),
      lowStockThreshold: Number(row.lowStockThreshold),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      product: {
        id: row.productId,
        name: row.productName,
        sku: row.productSku,
        status: row.productStatus,
      },
      variant: null,
    }));

    return {
      data,
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  async findTransactions(
    filters: ListInventoryTransactionsInput,
  ): Promise<{ data: InventoryTransactionRecord[]; total: number }> {
    const page = filters.page ?? APP_CONSTANTS.INVENTORY_DEFAULT_PAGE;
    const limit = filters.limit ?? APP_CONSTANTS.INVENTORY_DEFAULT_LIMIT;
    const where: Prisma.InventoryTransactionWhereInput = {};

    if (filters.productId) {
      where.productId = filters.productId;
    }
    if (filters.variantId) {
      where.variantId = filters.variantId;
    }
    if (filters.type) {
      where.type = filters.type;
    }
    if (filters.adminId) {
      where.adminId = filters.adminId;
    }
    if (filters.startDate || filters.endDate) {
      where.createdAt = {
        ...(filters.startDate ? { gte: filters.startDate } : {}),
        ...(filters.endDate ? { lte: filters.endDate } : {}),
      };
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.inventoryTransaction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: transactionSelect,
      }),
      this.prisma.inventoryTransaction.count({ where }),
    ]);

    return { data, total };
  }

  private async lockInventoryRow(
    tx: Prisma.TransactionClient,
    productId: string,
    variantId?: string | null,
  ): Promise<LockedInventoryRow | null> {
    const whereClause = variantId
      ? Prisma.sql`variant_id = ${variantId}`
      : Prisma.sql`product_id = ${productId} AND variant_id IS NULL`;
    const rows = await tx.$queryRaw<LockedInventoryRow[]>(Prisma.sql`
      SELECT
        id,
        product_id,
        total_stock,
        reserved_stock,
        available_stock,
        low_stock_threshold
      FROM inventory
      WHERE ${whereClause}
      FOR UPDATE
    `);

    if (rows.length === 0) {
      return null;
    }

    const row = rows[0];
    return {
      ...row,
      total_stock: Number(row.total_stock),
      reserved_stock: Number(row.reserved_stock),
      available_stock: Number(row.available_stock),
      low_stock_threshold: Number(row.low_stock_threshold),
    };
  }

  async addStock(params: {
    productId: string;
    variantId?: string | null;
    quantity: number;
    reason?: string;
    adminId: string;
    lowStockThreshold?: number;
  }): Promise<InventoryMutationResult> {
    return this.prisma.$transaction(async (tx) => {
      if (params.variantId) {
        await tx.inventory.upsert({
          where: { variantId: params.variantId },
          update: {},
          create: {
            productId: params.productId,
            variantId: params.variantId,
            totalStock: 0,
            reservedStock: 0,
            availableStock: 0,
            lowStockThreshold:
              params.lowStockThreshold ??
              APP_CONSTANTS.INVENTORY_DEFAULT_LOW_STOCK_THRESHOLD,
          },
        });
      } else {
        const existing = await tx.inventory.findFirst({
          where: { productId: params.productId, variantId: null },
          select: { id: true },
        });
        if (!existing) {
          await tx.inventory.create({
            data: {
              productId: params.productId,
              variantId: null,
              totalStock: 0,
              reservedStock: 0,
              availableStock: 0,
              lowStockThreshold:
                params.lowStockThreshold ??
                APP_CONSTANTS.INVENTORY_DEFAULT_LOW_STOCK_THRESHOLD,
            },
          });
        }
      }

      const locked = await this.lockInventoryRow(
        tx,
        params.productId,
        params.variantId,
      );
      if (!locked) {
        throw new InventoryNotFoundError();
      }

      const previousAvailableStock = locked.available_stock;
      const newAvailableStock = previousAvailableStock + params.quantity;
      const newTotalStock = locked.total_stock + params.quantity;

      const inventory = await tx.inventory.update({
        where: { id: locked.id },
        data: {
          totalStock: newTotalStock,
          availableStock: newAvailableStock,
          ...(params.lowStockThreshold !== undefined
            ? { lowStockThreshold: params.lowStockThreshold }
            : {}),
        },
        select: inventoryWithProductSelect,
      });

      const transaction = await tx.inventoryTransaction.create({
        data: {
          productId: params.productId,
          variantId: params.variantId ?? null,
          type: InventoryTransactionType.STOCK_ADDED,
          quantity: params.quantity,
          previousStock: previousAvailableStock,
          newStock: newAvailableStock,
          reason: params.reason ?? "Stock added by admin",
          adminId: params.adminId,
        },
        select: transactionSelect,
      });

      return {
        inventory,
        transaction,
        previousAvailableStock,
        newAvailableStock,
      };
    });
  }

  async removeStock(params: {
    productId: string;
    variantId?: string | null;
    quantity: number;
    reason: string;
    adminId: string;
  }): Promise<InventoryMutationResult> {
    return this.prisma.$transaction(async (tx) => {
      const locked = await this.lockInventoryRow(
        tx,
        params.productId,
        params.variantId,
      );
      if (!locked) {
        throw new InventoryNotFoundError();
      }
      if (
        locked.available_stock < params.quantity ||
        locked.total_stock < params.quantity
      ) {
        throw new InsufficientStockError();
      }

      const previousAvailableStock = locked.available_stock;
      const newAvailableStock = previousAvailableStock - params.quantity;
      const newTotalStock = locked.total_stock - params.quantity;

      const inventory = await tx.inventory.update({
        where: { id: locked.id },
        data: {
          totalStock: newTotalStock,
          availableStock: newAvailableStock,
        },
        select: inventoryWithProductSelect,
      });

      const transaction = await tx.inventoryTransaction.create({
        data: {
          productId: params.productId,
          variantId: params.variantId ?? null,
          type: InventoryTransactionType.STOCK_REMOVED,
          quantity: -params.quantity,
          previousStock: previousAvailableStock,
          newStock: newAvailableStock,
          reason: params.reason,
          adminId: params.adminId,
        },
        select: transactionSelect,
      });

      return {
        inventory,
        transaction,
        previousAvailableStock,
        newAvailableStock,
      };
    });
  }

  async adjustStock(params: {
    productId: string;
    variantId?: string | null;
    adjustment: number;
    reason: string;
    adminId: string;
    lowStockThreshold?: number;
  }): Promise<InventoryMutationResult> {
    return this.prisma.$transaction(async (tx) => {
      const locked = await this.lockInventoryRow(
        tx,
        params.productId,
        params.variantId,
      );
      if (!locked) {
        throw new InventoryNotFoundError();
      }

      const previousAvailableStock = locked.available_stock;
      const newAvailableStock = previousAvailableStock + params.adjustment;
      const newTotalStock = locked.total_stock + params.adjustment;

      if (newAvailableStock < 0 || newTotalStock < 0) {
        throw new NegativeStockError();
      }

      const inventory = await tx.inventory.update({
        where: { id: locked.id },
        data: {
          totalStock: newTotalStock,
          availableStock: newAvailableStock,
          ...(params.lowStockThreshold !== undefined
            ? { lowStockThreshold: params.lowStockThreshold }
            : {}),
        },
        select: inventoryWithProductSelect,
      });

      const transaction = await tx.inventoryTransaction.create({
        data: {
          productId: params.productId,
          variantId: params.variantId ?? null,
          type: InventoryTransactionType.STOCK_ADJUSTED,
          quantity: params.adjustment,
          previousStock: previousAvailableStock,
          newStock: newAvailableStock,
          reason: params.reason,
          adminId: params.adminId,
        },
        select: transactionSelect,
      });

      return {
        inventory,
        transaction,
        previousAvailableStock,
        newAvailableStock,
      };
    });
  }

  async reserveStock(params: {
    productId: string;
    variantId?: string | null;
    quantity: number;
    orderId: string;
  }): Promise<InventoryMutationResult> {
    return this.prisma.$transaction(async (tx) => {
      const locked = await this.lockInventoryRow(
        tx,
        params.productId,
        params.variantId,
      );
      if (!locked) {
        throw new InventoryNotFoundError();
      }
      if (locked.available_stock < params.quantity) {
        throw new InsufficientStockError();
      }

      const previousAvailableStock = locked.available_stock;
      const newAvailableStock = previousAvailableStock - params.quantity;
      const newReservedStock = locked.reserved_stock + params.quantity;

      const inventory = await tx.inventory.update({
        where: { id: locked.id },
        data: {
          availableStock: newAvailableStock,
          reservedStock: newReservedStock,
        },
        select: inventoryWithProductSelect,
      });

      const transaction = await tx.inventoryTransaction.create({
        data: {
          productId: params.productId,
          variantId: params.variantId ?? null,
          type: InventoryTransactionType.STOCK_RESERVED,
          quantity: -params.quantity,
          previousStock: previousAvailableStock,
          newStock: newAvailableStock,
          reason: `Stock reserved for order ${params.orderId}`,
          adminId: null,
        },
        select: transactionSelect,
      });

      return {
        inventory,
        transaction,
        previousAvailableStock,
        newAvailableStock,
      };
    });
  }

  async releaseReservedStock(params: {
    productId: string;
    variantId?: string | null;
    quantity: number;
    orderId: string;
  }): Promise<InventoryMutationResult> {
    return this.prisma.$transaction(async (tx) => {
      const locked = await this.lockInventoryRow(
        tx,
        params.productId,
        params.variantId,
      );
      if (!locked) {
        throw new InventoryNotFoundError();
      }
      if (locked.reserved_stock < params.quantity) {
        throw new InsufficientReservedStockError();
      }

      const previousAvailableStock = locked.available_stock;
      const newAvailableStock = previousAvailableStock + params.quantity;
      const newReservedStock = locked.reserved_stock - params.quantity;

      const inventory = await tx.inventory.update({
        where: { id: locked.id },
        data: {
          availableStock: newAvailableStock,
          reservedStock: newReservedStock,
        },
        select: inventoryWithProductSelect,
      });

      const transaction = await tx.inventoryTransaction.create({
        data: {
          productId: params.productId,
          variantId: params.variantId ?? null,
          type: InventoryTransactionType.STOCK_RELEASED,
          quantity: params.quantity,
          previousStock: previousAvailableStock,
          newStock: newAvailableStock,
          reason: `Reserved stock released for order ${params.orderId}`,
          adminId: null,
        },
        select: transactionSelect,
      });

      return {
        inventory,
        transaction,
        previousAvailableStock,
        newAvailableStock,
      };
    });
  }

  async confirmStockSale(params: {
    productId: string;
    variantId?: string | null;
    quantity: number;
    orderId: string;
  }): Promise<InventoryMutationResult> {
    return this.prisma.$transaction(async (tx) => {
      const locked = await this.lockInventoryRow(
        tx,
        params.productId,
        params.variantId,
      );
      if (!locked) {
        throw new InventoryNotFoundError();
      }
      if (
        locked.reserved_stock < params.quantity ||
        locked.total_stock < params.quantity
      ) {
        throw new InsufficientReservedStockError();
      }

      const previousAvailableStock = locked.available_stock;
      const newReservedStock = locked.reserved_stock - params.quantity;
      const newTotalStock = locked.total_stock - params.quantity;

      const inventory = await tx.inventory.update({
        where: { id: locked.id },
        data: {
          reservedStock: newReservedStock,
          totalStock: newTotalStock,
        },
        select: inventoryWithProductSelect,
      });

      const transaction = await tx.inventoryTransaction.create({
        data: {
          productId: params.productId,
          variantId: params.variantId ?? null,
          type: InventoryTransactionType.STOCK_SOLD,
          quantity: -params.quantity,
          previousStock: previousAvailableStock,
          newStock: previousAvailableStock,
          reason: `Stock sold for order ${params.orderId}`,
          adminId: null,
        },
        select: transactionSelect,
      });

      return {
        inventory,
        transaction,
        previousAvailableStock,
        newAvailableStock: previousAvailableStock,
      };
    });
  }
}
