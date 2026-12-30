import { InventoryTransactionType } from "../../../generated/prisma";
import {
  APP_CONSTANTS,
  CACHE_KEYS,
  CACHE_TTL,
  INVENTORY_ERROR_MESSAGES,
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
  InventoryDetailResponseDTO,
  InventoryListDTO,
  InventoryResponseDTO,
  InventoryTransactionListDTO,
  LowStockInventoryListDTO,
  toInventoryDetailResponseDTO,
  toInventoryResponseDTO,
  toInventoryTransactionResponseDTO,
  toLowStockInventoryItemDTO,
} from "./inventory.dto";
import {
  InsufficientReservedStockError,
  InsufficientStockError,
  InventoryNotFoundError,
  InventoryRepository,
  NegativeStockError,
} from "./inventory.repository";
import type {
  AddStockInput,
  AdjustStockInput,
  ListInventoryInput,
  ListInventoryTransactionsInput,
  LowStockInventoryInput,
  ProductHistoryQueryInput,
  RemoveStockInput,
} from "./inventory.validation";

function cacheHash(filters: object): string {
  return Buffer.from(JSON.stringify(filters)).toString("base64url");
}

export class InventoryService {
  constructor(private readonly inventoryRepository: InventoryRepository) {}

  async list(filters: ListInventoryInput): Promise<InventoryListDTO> {
    const cacheKey = CACHE_KEYS.inventory.list(cacheHash(filters));
    const cached = await getCacheJson<InventoryListDTO>(cacheKey);
    if (cached) {
      return cached;
    }

    const page = filters.page ?? APP_CONSTANTS.INVENTORY_DEFAULT_PAGE;
    const limit = filters.limit ?? APP_CONSTANTS.INVENTORY_DEFAULT_LIMIT;
    const result = await this.inventoryRepository.findMany(filters);
    const response: InventoryListDTO = {
      data: result.data.map(toInventoryResponseDTO),
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };

    await setCacheJson(cacheKey, response, CACHE_TTL.INVENTORY);
    logger.info(
      { event: "inventory.list.fetched", count: response.data.length },
      "Inventory fetched",
    );
    return response;
  }

  async getByProductId(productId: string): Promise<InventoryDetailResponseDTO> {
    const cacheKey = CACHE_KEYS.inventory.detail(productId);
    const cached = await getCacheJson<InventoryDetailResponseDTO>(cacheKey);
    if (cached) {
      return cached;
    }

    const result = await this.inventoryRepository.findByProductId(
      productId,
      APP_CONSTANTS.INVENTORY_RECENT_TRANSACTIONS_LIMIT,
    );
    if (!result) {
      throw notFoundError(INVENTORY_ERROR_MESSAGES.NOT_FOUND);
    }

    const response = toInventoryDetailResponseDTO(
      result.inventory,
      result.recentTransactions,
    );
    await setCacheJson(cacheKey, response, CACHE_TTL.INVENTORY);
    logger.info(
      { event: "inventory.product.fetched", productId },
      "Inventory fetched for product",
    );
    return response;
  }

  async getLowStock(
    filters: LowStockInventoryInput,
  ): Promise<LowStockInventoryListDTO> {
    const cacheKey = CACHE_KEYS.inventory.lowStock(cacheHash(filters));
    const cached = await getCacheJson<LowStockInventoryListDTO>(cacheKey);
    if (cached) {
      return cached;
    }

    const page = filters.page ?? APP_CONSTANTS.INVENTORY_DEFAULT_PAGE;
    const limit = filters.limit ?? APP_CONSTANTS.INVENTORY_DEFAULT_LIMIT;
    const result = await this.inventoryRepository.findLowStock(filters);
    const response: LowStockInventoryListDTO = {
      data: result.data.map(toLowStockInventoryItemDTO),
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };

    await setCacheJson(cacheKey, response, CACHE_TTL.INVENTORY);
    logger.info(
      { event: "inventory.low_stock.fetched", count: response.data.length },
      "Low stock inventory fetched",
    );
    return response;
  }

  async getHistory(
    filters: ListInventoryTransactionsInput,
  ): Promise<InventoryTransactionListDTO> {
    const page = filters.page ?? APP_CONSTANTS.INVENTORY_DEFAULT_PAGE;
    const limit = filters.limit ?? APP_CONSTANTS.INVENTORY_DEFAULT_LIMIT;
    const result = await this.inventoryRepository.findTransactions(filters);
    const response: InventoryTransactionListDTO = {
      data: result.data.map(toInventoryTransactionResponseDTO),
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };

    logger.info(
      {
        event: "inventory.history.fetched",
        productId: filters.productId,
        type: filters.type,
        count: response.data.length,
      },
      "Inventory transaction history fetched",
    );
    return response;
  }

  async getProductHistory(
    productId: string,
    filters: ProductHistoryQueryInput,
  ): Promise<InventoryTransactionListDTO> {
    await this.ensureProductExists(productId);
    return this.getHistory({ ...filters, productId });
  }

  async addStock(
    productId: string,
    input: AddStockInput,
    adminId: string,
  ): Promise<InventoryResponseDTO> {
    await this.ensureProductExists(productId);

    try {
      const result = await this.inventoryRepository.addStock({
        productId,
        quantity: input.quantity,
        reason: input.reason,
        adminId,
        lowStockThreshold: input.lowStockThreshold,
      });
      await this.invalidateInventoryCaches(productId);
      logger.info(
        {
          event: "inventory.stock.added",
          productId,
          adminId,
          transactionType: InventoryTransactionType.STOCK_ADDED,
          quantity: input.quantity,
          previousStock: result.previousAvailableStock,
          newStock: result.newAvailableStock,
        },
        "Stock added successfully",
      );
      return toInventoryResponseDTO(result.inventory);
    } catch (error) {
      this.logFailure("inventory.stock.add_failed", productId, adminId, error);
      throw this.mapDomainError(error);
    }
  }

  async removeStock(
    productId: string,
    input: RemoveStockInput,
    adminId: string,
  ): Promise<InventoryResponseDTO> {
    await this.ensureProductExists(productId);

    try {
      const result = await this.inventoryRepository.removeStock({
        productId,
        quantity: input.quantity,
        reason: input.reason,
        adminId,
      });
      await this.invalidateInventoryCaches(productId);
      logger.info(
        {
          event: "inventory.stock.removed",
          productId,
          adminId,
          transactionType: InventoryTransactionType.STOCK_REMOVED,
          quantity: -input.quantity,
          previousStock: result.previousAvailableStock,
          newStock: result.newAvailableStock,
        },
        "Stock removed successfully",
      );
      return toInventoryResponseDTO(result.inventory);
    } catch (error) {
      this.logFailure(
        "inventory.stock.remove_failed",
        productId,
        adminId,
        error,
      );
      throw this.mapDomainError(error);
    }
  }

  async adjustStock(
    productId: string,
    input: AdjustStockInput,
    adminId: string,
  ): Promise<InventoryResponseDTO> {
    await this.ensureProductExists(productId);

    try {
      const result = await this.inventoryRepository.adjustStock({
        productId,
        adjustment: input.adjustment,
        reason: input.reason,
        adminId,
        lowStockThreshold: input.lowStockThreshold,
      });
      await this.invalidateInventoryCaches(productId);
      logger.info(
        {
          event: "inventory.stock.adjusted",
          productId,
          adminId,
          transactionType: InventoryTransactionType.STOCK_ADJUSTED,
          quantity: input.adjustment,
          previousStock: result.previousAvailableStock,
          newStock: result.newAvailableStock,
        },
        "Inventory adjusted successfully",
      );
      return toInventoryResponseDTO(result.inventory);
    } catch (error) {
      this.logFailure(
        "inventory.stock.adjust_failed",
        productId,
        adminId,
        error,
      );
      throw this.mapDomainError(error);
    }
  }

  async getByVariantId(variantId: string): Promise<InventoryDetailResponseDTO> {
    const cacheKey = CACHE_KEYS.inventory.variantDetail(variantId);
    const cached = await getCacheJson<InventoryDetailResponseDTO>(cacheKey);
    if (cached) {
      return cached;
    }

    const result = await this.inventoryRepository.findByVariantId(
      variantId,
      APP_CONSTANTS.INVENTORY_RECENT_TRANSACTIONS_LIMIT,
    );
    if (!result) {
      throw notFoundError(INVENTORY_ERROR_MESSAGES.NOT_FOUND);
    }

    const response = toInventoryDetailResponseDTO(
      result.inventory,
      result.recentTransactions,
    );
    await setCacheJson(cacheKey, response, CACHE_TTL.INVENTORY);
    return response;
  }

  async getVariantHistory(
    variantId: string,
    filters: ProductHistoryQueryInput,
  ): Promise<InventoryTransactionListDTO> {
    const variant = await this.inventoryRepository.findVariantById(variantId);
    if (!variant) {
      throw notFoundError(INVENTORY_ERROR_MESSAGES.NOT_FOUND);
    }
    return this.getHistory({ ...filters, variantId });
  }

  async addVariantStock(
    variantId: string,
    input: AddStockInput,
    adminId: string,
  ): Promise<InventoryResponseDTO> {
    const variant = await this.inventoryRepository.findVariantById(variantId);
    if (!variant) {
      throw notFoundError(INVENTORY_ERROR_MESSAGES.NOT_FOUND);
    }

    try {
      const result = await this.inventoryRepository.addStock({
        productId: variant.productId,
        variantId,
        quantity: input.quantity,
        reason: input.reason,
        adminId,
        lowStockThreshold: input.lowStockThreshold,
      });
      await this.invalidateInventoryCaches(variant.productId, variantId);
      return toInventoryResponseDTO(result.inventory);
    } catch (error) {
      this.logFailure("inventory.variant.stock.add_failed", variant.productId, adminId, error);
      throw this.mapDomainError(error);
    }
  }

  async removeVariantStock(
    variantId: string,
    input: RemoveStockInput,
    adminId: string,
  ): Promise<InventoryResponseDTO> {
    const variant = await this.inventoryRepository.findVariantById(variantId);
    if (!variant) {
      throw notFoundError(INVENTORY_ERROR_MESSAGES.NOT_FOUND);
    }

    try {
      const result = await this.inventoryRepository.removeStock({
        productId: variant.productId,
        variantId,
        quantity: input.quantity,
        reason: input.reason,
        adminId,
      });
      await this.invalidateInventoryCaches(variant.productId, variantId);
      return toInventoryResponseDTO(result.inventory);
    } catch (error) {
      this.logFailure("inventory.variant.stock.remove_failed", variant.productId, adminId, error);
      throw this.mapDomainError(error);
    }
  }

  async adjustVariantStock(
    variantId: string,
    input: AdjustStockInput,
    adminId: string,
  ): Promise<InventoryResponseDTO> {
    const variant = await this.inventoryRepository.findVariantById(variantId);
    if (!variant) {
      throw notFoundError(INVENTORY_ERROR_MESSAGES.NOT_FOUND);
    }

    try {
      const result = await this.inventoryRepository.adjustStock({
        productId: variant.productId,
        variantId,
        adjustment: input.adjustment,
        reason: input.reason,
        adminId,
        lowStockThreshold: input.lowStockThreshold,
      });
      await this.invalidateInventoryCaches(variant.productId, variantId);
      return toInventoryResponseDTO(result.inventory);
    } catch (error) {
      this.logFailure("inventory.variant.stock.adjust_failed", variant.productId, adminId, error);
      throw this.mapDomainError(error);
    }
  }

  async reserveStock(
    productId: string,
    quantity: number,
    orderId: string,
    variantId?: string | null,
  ): Promise<InventoryResponseDTO> {
    this.assertPositiveInteger(quantity);

    try {
      const result = await this.inventoryRepository.reserveStock({
        productId,
        variantId: variantId ?? null,
        quantity,
        orderId,
      });
      await this.invalidateInventoryCaches(productId, variantId);
      logger.info(
        {
          event: "inventory.stock.reserved",
          productId,
          variantId: variantId ?? null,
          orderId,
          transactionType: InventoryTransactionType.STOCK_RESERVED,
          quantity: -quantity,
          previousStock: result.previousAvailableStock,
          newStock: result.newAvailableStock,
        },
        "Stock reserved successfully",
      );
      return toInventoryResponseDTO(result.inventory);
    } catch (error) {
      this.logFailure(
        "inventory.stock.reserve_failed",
        productId,
        undefined,
        error,
      );
      throw this.mapDomainError(error);
    }
  }

  async releaseReservedStock(
    productId: string,
    quantity: number,
    orderId: string,
    variantId?: string | null,
  ): Promise<InventoryResponseDTO> {
    this.assertPositiveInteger(quantity);

    try {
      const result = await this.inventoryRepository.releaseReservedStock({
        productId,
        variantId: variantId ?? null,
        quantity,
        orderId,
      });
      await this.invalidateInventoryCaches(productId, variantId);
      logger.info(
        {
          event: "inventory.stock.released",
          productId,
          variantId: variantId ?? null,
          orderId,
          transactionType: InventoryTransactionType.STOCK_RELEASED,
          quantity,
          previousStock: result.previousAvailableStock,
          newStock: result.newAvailableStock,
        },
        "Reserved stock released successfully",
      );
      return toInventoryResponseDTO(result.inventory);
    } catch (error) {
      this.logFailure(
        "inventory.stock.release_failed",
        productId,
        undefined,
        error,
      );
      throw this.mapDomainError(error);
    }
  }

  async confirmStockSale(
    productId: string,
    quantity: number,
    orderId: string,
    variantId?: string | null,
  ): Promise<InventoryResponseDTO> {
    this.assertPositiveInteger(quantity);

    try {
      const result = await this.inventoryRepository.confirmStockSale({
        productId,
        variantId: variantId ?? null,
        quantity,
        orderId,
      });
      await this.invalidateInventoryCaches(productId, variantId);
      logger.info(
        {
          event: "inventory.stock.sold",
          productId,
          variantId: variantId ?? null,
          orderId,
          transactionType: InventoryTransactionType.STOCK_SOLD,
          quantity: -quantity,
          previousStock: result.previousAvailableStock,
          newStock: result.newAvailableStock,
        },
        "Stock sale confirmed successfully",
      );
      return toInventoryResponseDTO(result.inventory);
    } catch (error) {
      this.logFailure(
        "inventory.stock.confirm_sale_failed",
        productId,
        undefined,
        error,
      );
      throw this.mapDomainError(error);
    }
  }

  private assertPositiveInteger(quantity: number): void {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw badRequest(INVENTORY_ERROR_MESSAGES.INVALID_QUANTITY);
    }
  }

  private async ensureProductExists(productId: string): Promise<void> {
    const product = await this.inventoryRepository.findProductById(productId);
    if (!product) {
      throw notFoundError(INVENTORY_ERROR_MESSAGES.PRODUCT_NOT_FOUND);
    }
  }

  private async invalidateInventoryCaches(
    productId: string,
    variantId?: string | null,
  ): Promise<void> {
    const keys = [
      CACHE_KEYS.inventory.detail(productId),
      CACHE_KEYS.variants.productList(productId),
      CACHE_KEYS.products.detail(productId),
      ...(variantId ? [CACHE_KEYS.inventory.variantDetail(variantId)] : []),
    ];
    await invalidateCacheKeys(...keys);
    await invalidateCachePattern(CACHE_KEYS.inventory.listPattern);
    await invalidateCachePattern(CACHE_KEYS.inventory.lowStockPattern);
  }

  private mapDomainError(error: unknown): unknown {
    if (error instanceof InventoryNotFoundError) {
      return notFoundError(INVENTORY_ERROR_MESSAGES.NOT_FOUND);
    }
    if (error instanceof InsufficientStockError) {
      return badRequest(INVENTORY_ERROR_MESSAGES.INSUFFICIENT_STOCK);
    }
    if (error instanceof InsufficientReservedStockError) {
      return badRequest(INVENTORY_ERROR_MESSAGES.INSUFFICIENT_RESERVED_STOCK);
    }
    if (error instanceof NegativeStockError) {
      return badRequest(INVENTORY_ERROR_MESSAGES.NEGATIVE_STOCK);
    }
    return error;
  }

  private logFailure(
    event: string,
    productId: string,
    adminId: string | undefined,
    error: unknown,
  ): void {
    logger.warn(
      {
        event,
        productId,
        ...(adminId ? { adminId } : {}),
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Inventory operation failed",
    );
  }
}
