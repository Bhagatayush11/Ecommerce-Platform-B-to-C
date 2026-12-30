import { Prisma, PrismaClient } from "../../../generated/prisma";
import type {
  CachedCartRecord,
  CartProductRecord,
} from "./cart.dto";

const cartProductSelect = {
  id: true,
  name: true,
  slug: true,
  sku: true,
  price: true,
  status: true,
  hasVariants: true,
  category: {
    select: {
      isActive: true,
    },
  },
  images: {
    where: { isPrimary: true, deletionPending: false, variantId: null },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    take: 1,
    select: {
      imageUrl: true,
    },
  },
  inventory: {
    where: { variantId: null },
    take: 1,
    select: {
      availableStock: true,
    },
  },
  variants: {
    select: {
      id: true,
      sku: true,
      price: true,
      status: true,
      attributes: {
        orderBy: [{ attribute: { name: "asc" } }],
        select: {
          attribute: {
            select: { id: true, name: true },
          },
          attributeValue: {
            select: { id: true, value: true, colorHex: true },
          },
        },
      },
      images: {
        where: { deletionPending: false },
        orderBy: [{ isPrimary: "desc" }, { position: "asc" }],
        take: 1,
        select: {
          imageUrl: true,
        },
      },
      inventory: {
        select: {
          availableStock: true,
        },
      },
    },
  },
} satisfies Prisma.ProductSelect;

const cartStructureSelect = {
  id: true,
  userId: true,
  items: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      productId: true,
      variantId: true,
      quantity: true,
    },
  },
} satisfies Prisma.CartSelect;

export class CartRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findCartStructureByUserId(userId: string): Promise<CachedCartRecord | null> {
    return this.prisma.cart.findUnique({
      where: { userId },
      select: cartStructureSelect,
    });
  }

  findProductForCart(productId: string): Promise<CartProductRecord | null> {
    return this.prisma.product.findUnique({
      where: { id: productId },
      select: cartProductSelect,
    });
  }

  findProductsForCart(productIds: string[]): Promise<CartProductRecord[]> {
    if (productIds.length === 0) {
      return Promise.resolve([]);
    }
    return this.prisma.product.findMany({
      where: { id: { in: productIds } },
      select: cartProductSelect,
    });
  }

  async findCartItemByUserAndProduct(
    userId: string,
    productId: string,
    variantId?: string | null,
  ): Promise<{ id: string; cartId: string; productId: string; variantId: string | null; quantity: number } | null> {
    const variantKey = variantId ?? "";
    const cart = await this.prisma.cart.findUnique({
      where: { userId },
      select: {
        id: true,
        items: {
          where: { productId, variantKey },
          take: 1,
          select: {
            id: true,
            productId: true,
            variantId: true,
            quantity: true,
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return null;
    }

    return {
      ...cart.items[0],
      cartId: cart.id,
    };
  }

  async findCartItemByIdentifier(
    userId: string,
    identifier: string,
  ): Promise<{ id: string; cartId: string; productId: string; variantId: string | null; quantity: number } | null> {
    const cart = await this.prisma.cart.findUnique({
      where: { userId },
      select: {
        id: true,
        items: {
          where: {
            OR: [
              { id: identifier },
              { variantId: identifier },
              { productId: identifier, variantKey: "" },
            ],
          },
          take: 1,
          select: {
            id: true,
            productId: true,
            variantId: true,
            quantity: true,
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return null;
    }

    return {
      ...cart.items[0],
      cartId: cart.id,
    };
  }

  async upsertCartItem(
    userId: string,
    productId: string,
    quantityToAdd: number,
    variantId?: string | null,
  ): Promise<CachedCartRecord> {
    const normalizedVariantId = variantId ?? null;
    const variantKey = normalizedVariantId ?? "";

    return this.prisma.$transaction(async (tx) => {
      const cart = await tx.cart.upsert({
        where: { userId },
        update: {},
        create: { userId },
        select: { id: true },
      });

      await tx.cartItem.upsert({
        where: {
          cartId_productId_variantKey: {
            cartId: cart.id,
            productId,
            variantKey,
          },
        },
        update: {
          quantity: { increment: quantityToAdd },
        },
        create: {
          cartId: cart.id,
          productId,
          variantId: normalizedVariantId,
          variantKey,
          quantity: quantityToAdd,
        },
      });

      const updated = await tx.cart.findUnique({
        where: { id: cart.id },
        select: cartStructureSelect,
      });

      return updated ?? { id: cart.id, userId, items: [] };
    });
  }

  async updateCartItemQuantityById(
    userId: string,
    itemId: string,
    quantity: number,
  ): Promise<CachedCartRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!cart) {
        return null;
      }

      const result = await tx.cartItem.updateMany({
        where: { id: itemId, cartId: cart.id },
        data: { quantity },
      });
      if (result.count === 0) {
        return null;
      }

      return tx.cart.findUnique({
        where: { id: cart.id },
        select: cartStructureSelect,
      });
    });
  }

  async removeCartItemById(
    userId: string,
    itemId: string,
  ): Promise<CachedCartRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!cart) {
        return null;
      }

      const result = await tx.cartItem.deleteMany({
        where: { id: itemId, cartId: cart.id },
      });
      if (result.count === 0) {
        return null;
      }

      return tx.cart.findUnique({
        where: { id: cart.id },
        select: cartStructureSelect,
      });
    });
  }

  async clearCart(userId: string): Promise<string | null> {
    return this.prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!cart) {
        return null;
      }

      await tx.cartItem.deleteMany({
        where: { cartId: cart.id },
      });
      return cart.id;
    });
  }
}
