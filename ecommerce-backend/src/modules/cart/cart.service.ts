import {
  APP_CONSTANTS,
  CACHE_KEYS,
  CACHE_TTL,
  CART_ERROR_MESSAGES,
} from "../../common/constants";
import { badRequest, notFoundError } from "../../common/errors/http-errors";
import {
  getCacheJson,
  invalidateCacheKeys,
  setCacheJson,
} from "../../common/utils/cache";
import { logger } from "../../config/logger";
import {
  CachedCartRecord,
  CartProductRecord,
  CartResponseDTO,
  toCartResponseDTO,
  toEmptyCartDTO,
} from "./cart.dto";
import { CartRepository } from "./cart.repository";
import type { AddCartItemInput, UpdateCartItemInput } from "./cart.validation";

export class CartService {
  constructor(private readonly cartRepository: CartRepository) {}

  async getCart(userId: string): Promise<CartResponseDTO> {
    const cacheKey = CACHE_KEYS.cart.user(userId);
    let cart = await getCacheJson<CachedCartRecord>(cacheKey);

    if (!cart) {
      cart = await this.cartRepository.findCartStructureByUserId(userId);
      if (cart) {
        await setCacheJson(cacheKey, cart, CACHE_TTL.CART);
      }
    }

    if (!cart || cart.items.length === 0) {
      logger.info(
        { event: "cart.fetched", userId, cartId: cart?.id ?? null, itemCount: 0 },
        "Cart fetched",
      );
      return toEmptyCartDTO(cart?.id ?? null);
    }

    // Always hydrate live product prices, active status, and stock availability.
    const productIds = cart.items.map((item) => item.productId);
    const products = await this.cartRepository.findProductsForCart(productIds);
    const response = toCartResponseDTO(cart, products);

    logger.info(
      {
        event: "cart.fetched",
        userId,
        cartId: cart.id,
        itemCount: response.totalItems,
      },
      "Cart fetched",
    );
    return response;
  }

  async addItem(
    userId: string,
    input: AddCartItemInput,
  ): Promise<CartResponseDTO> {
    const product = await this.validatePurchasableProduct(
      userId,
      input.productId,
      input.variantId ?? null,
    );

    const existingItem =
      await this.cartRepository.findCartItemByUserAndProduct(
        userId,
        input.productId,
        input.variantId ?? null,
      );
    const resultingQuantity = (existingItem?.quantity ?? 0) + input.quantity;

    if (resultingQuantity > APP_CONSTANTS.CART_MAX_ITEM_QUANTITY) {
      throw badRequest(CART_ERROR_MESSAGES.MAX_QUANTITY_EXCEEDED);
    }

    this.validateAvailableStock(
      userId,
      product,
      resultingQuantity,
      input.variantId ?? null,
    );

    const updatedCart = await this.cartRepository.upsertCartItem(
      userId,
      input.productId,
      input.quantity,
      input.variantId ?? null,
    );
    await invalidateCacheKeys(CACHE_KEYS.cart.user(userId));

    const products = await this.cartRepository.findProductsForCart(
      updatedCart.items.map((item) => item.productId),
    );
    const response = toCartResponseDTO(updatedCart, products);

    logger.info(
      {
        event: "cart.item.added",
        userId,
        cartId: updatedCart.id,
        productId: input.productId,
        variantId: input.variantId ?? null,
        quantity: input.quantity,
        totalQuantity: resultingQuantity,
      },
      "Cart item added successfully",
    );
    return response;
  }

  async updateItemQuantity(
    userId: string,
    identifier: string,
    input: UpdateCartItemInput,
  ): Promise<CartResponseDTO> {
    const existingItem =
      await this.cartRepository.findCartItemByIdentifier(userId, identifier);
    if (!existingItem) {
      throw notFoundError(CART_ERROR_MESSAGES.ITEM_NOT_FOUND);
    }

    const product = await this.validatePurchasableProduct(
      userId,
      existingItem.productId,
      existingItem.variantId,
    );
    this.validateAvailableStock(
      userId,
      product,
      input.quantity,
      existingItem.variantId,
    );

    const updatedCart = await this.cartRepository.updateCartItemQuantityById(
      userId,
      existingItem.id,
      input.quantity,
    );
    if (!updatedCart) {
      throw notFoundError(CART_ERROR_MESSAGES.ITEM_NOT_FOUND);
    }

    await invalidateCacheKeys(CACHE_KEYS.cart.user(userId));

    const products = await this.cartRepository.findProductsForCart(
      updatedCart.items.map((item) => item.productId),
    );
    const response = toCartResponseDTO(updatedCart, products);

    logger.info(
      {
        event: "cart.item.updated",
        userId,
        cartId: updatedCart.id,
        itemId: existingItem.id,
        productId: existingItem.productId,
        variantId: existingItem.variantId,
        quantity: input.quantity,
      },
      "Cart item quantity updated",
    );
    return response;
  }

  async removeItem(
    userId: string,
    identifier: string,
  ): Promise<CartResponseDTO> {
    const existingItem =
      await this.cartRepository.findCartItemByIdentifier(userId, identifier);
    if (!existingItem) {
      throw notFoundError(CART_ERROR_MESSAGES.ITEM_NOT_FOUND);
    }

    const updatedCart = await this.cartRepository.removeCartItemById(
      userId,
      existingItem.id,
    );
    if (!updatedCart) {
      throw notFoundError(CART_ERROR_MESSAGES.ITEM_NOT_FOUND);
    }

    await invalidateCacheKeys(CACHE_KEYS.cart.user(userId));

    const products = await this.cartRepository.findProductsForCart(
      updatedCart.items.map((item) => item.productId),
    );
    const response = toCartResponseDTO(updatedCart, products);

    logger.info(
      {
        event: "cart.item.removed",
        userId,
        cartId: updatedCart.id,
        itemId: existingItem.id,
        productId: existingItem.productId,
        variantId: existingItem.variantId,
      },
      "Cart item removed successfully",
    );
    return response;
  }

  async clearCart(userId: string): Promise<void> {
    const cartId = await this.cartRepository.clearCart(userId);
    await invalidateCacheKeys(CACHE_KEYS.cart.user(userId));

    logger.info(
      { event: "cart.cleared", userId, cartId },
      "Cart cleared successfully",
    );
  }

  private async validatePurchasableProduct(
    userId: string,
    productId: string,
    variantId: string | null = null,
  ): Promise<CartProductRecord> {
    const product = await this.cartRepository.findProductForCart(productId);
    if (!product) {
      throw notFoundError(CART_ERROR_MESSAGES.PRODUCT_NOT_FOUND);
    }

    if (product.status !== "ACTIVE" || !product.category.isActive) {
      logger.warn(
        {
          event: "cart.product.unavailable",
          userId,
          productId,
          productStatus: product.status,
          categoryActive: product.category.isActive,
        },
        "Product unavailable for cart",
      );
      throw badRequest(CART_ERROR_MESSAGES.PRODUCT_UNAVAILABLE);
    }

    if (product.hasVariants && !variantId) {
      throw badRequest(CART_ERROR_MESSAGES.VARIANT_REQUIRED);
    }

    if (variantId) {
      const variant = product.variants.find((v) => v.id === variantId);
      if (!variant) {
        throw notFoundError(CART_ERROR_MESSAGES.VARIANT_NOT_FOUND);
      }
      if (variant.status !== "ACTIVE") {
        throw badRequest(CART_ERROR_MESSAGES.VARIANT_UNAVAILABLE);
      }
    }

    return product;
  }

  private validateAvailableStock(
    userId: string,
    product: CartProductRecord,
    requestedQuantity: number,
    variantId: string | null = null,
  ): void {
    const variant = variantId
      ? product.variants.find((v) => v.id === variantId) ?? null
      : null;
    const availableStock = variant
      ? variant.inventory?.availableStock ?? null
      : product.inventory[0]?.availableStock ?? null;
    if (availableStock !== null && availableStock < requestedQuantity) {
      logger.warn(
        {
          event: "cart.stock.insufficient",
          userId,
          productId: product.id,
          variantId,
          requestedQuantity,
          availableStock,
        },
        "Insufficient stock for requested quantity",
      );
      throw badRequest(CART_ERROR_MESSAGES.INSUFFICIENT_STOCK);
    }
  }
}
