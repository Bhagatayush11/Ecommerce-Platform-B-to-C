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
  category: {
    select: {
      isActive: true,
    },
  },
  images: {
    where: { isPrimary: true, deletionPending: false },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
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
} satisfies Prisma.ProductSelect;

export class CartRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findCartStructureByUserId(userId: string): Promise<CachedCartRecord | null> {
    return this.prisma.cart.findUnique({
      where: { userId },
      select: {
        id: true,
        userId: true,
        items: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            productId: true,
            quantity: true,
          },
        },
      },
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
  ): Promise<{ id: string; cartId: string; quantity: number } | null> {
    const cart = await this.prisma.cart.findUnique({
      where: { userId },
      select: {
        id: true,
        items: {
          where: { productId },
          take: 1,
          select: {
            id: true,
            quantity: true,
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return null;
    }

    return {
      id: cart.items[0].id,
      cartId: cart.id,
      quantity: cart.items[0].quantity,
    };
  }

  async upsertCartItem(
    userId: string,
    productId: string,
    quantityToAdd: number,
  ): Promise<CachedCartRecord> {
    return this.prisma.$transaction(async (tx) => {
      const cart = await tx.cart.upsert({
        where: { userId },
        update: {},
        create: { userId },
        select: { id: true },
      });

      await tx.cartItem.upsert({
        where: {
          cartId_productId: {
            cartId: cart.id,
            productId,
          },
        },
        update: {
          quantity: { increment: quantityToAdd },
        },
        create: {
          cartId: cart.id,
          productId,
          quantity: quantityToAdd,
        },
      });

      const updated = await tx.cart.findUnique({
        where: { id: cart.id },
        select: {
          id: true,
          userId: true,
          items: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              productId: true,
              quantity: true,
            },
          },
        },
      });

      return updated ?? { id: cart.id, userId, items: [] };
    });
  }

  async updateCartItemQuantity(
    userId: string,
    productId: string,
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
        where: { cartId: cart.id, productId },
        data: { quantity },
      });
      if (result.count === 0) {
        return null;
      }

      return tx.cart.findUnique({
        where: { id: cart.id },
        select: {
          id: true,
          userId: true,
          items: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              productId: true,
              quantity: true,
            },
          },
        },
      });
    });
  }

  async removeCartItem(
    userId: string,
    productId: string,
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
        where: { cartId: cart.id, productId },
      });
      if (result.count === 0) {
        return null;
      }

      return tx.cart.findUnique({
        where: { id: cart.id },
        select: {
          id: true,
          userId: true,
          items: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              productId: true,
              quantity: true,
            },
          },
        },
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
