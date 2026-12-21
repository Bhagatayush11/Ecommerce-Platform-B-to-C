import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "../../../generated/prisma";
import {
  CACHE_KEYS,
  CART_ERROR_MESSAGES,
} from "../../../src/common/constants";
import * as cache from "../../../src/common/utils/cache";
import { CartRepository } from "../../../src/modules/cart/cart.repository";
import { CartService } from "../../../src/modules/cart/cart.service";

vi.mock("../../../src/common/utils/cache", () => ({
  getCacheJson: vi.fn().mockResolvedValue(null),
  setCacheJson: vi.fn().mockResolvedValue(true),
  invalidateCacheKeys: vi.fn().mockResolvedValue(true),
}));

function makeProduct(overrides: Partial<{
  id: string;
  name: string;
  price: string;
  status: string;
  categoryActive: boolean;
  availableStock: number | null;
}> = {}) {
  return {
    id: overrides.id ?? "prod-1",
    name: overrides.name ?? "Sample Product",
    slug: "sample-product",
    sku: "SKU-001",
    price: new Prisma.Decimal(overrides.price ?? "199.95"),
    status: overrides.status ?? "ACTIVE",
    category: { isActive: overrides.categoryActive ?? true },
    images: [{ imageUrl: "https://example.test/image.png" }],
    inventory:
      overrides.availableStock === null
        ? null
        : { availableStock: overrides.availableStock ?? 20 },
  };
}

function makeRepositoryMock() {
  return {
    findCartStructureByUserId: vi.fn(),
    findProductForCart: vi.fn(),
    findProductsForCart: vi.fn(),
    findCartItemByUserAndProduct: vi.fn(),
    upsertCartItem: vi.fn(),
    updateCartItemQuantity: vi.fn(),
    removeCartItem: vi.fn(),
    clearCart: vi.fn(),
  };
}

describe("CartService", () => {
  let repo: ReturnType<typeof makeRepositoryMock>;
  let service: CartService;

  beforeEach(() => {
    vi.clearAllMocks();
    repo = makeRepositoryMock();
    service = new CartService(repo as unknown as CartRepository);
  });

  it("returns an empty cart when user has no cart yet", async () => {
    repo.findCartStructureByUserId.mockResolvedValue(null);

    const cart = await service.getCart("user-1");
    expect(cart).toEqual({
      id: null,
      items: [],
      totalItems: 0,
      subtotal: "0.00",
      totalAmount: "0.00",
    });
  });

  it("hydrates cached cart structure with live product prices and calculates totals exactly", async () => {
    vi.mocked(cache.getCacheJson).mockResolvedValueOnce({
      id: "cart-1",
      userId: "user-1",
      items: [
        { id: "ci-1", productId: "prod-1", quantity: 3 },
        { id: "ci-2", productId: "prod-2", quantity: 2 },
      ],
    });
    repo.findProductsForCart.mockResolvedValue([
      makeProduct({ id: "prod-1", price: "10.10", availableStock: 10 }),
      makeProduct({ id: "prod-2", price: "0.20", availableStock: 1 }),
    ]);

    const cart = await service.getCart("user-1");
    expect(repo.findCartStructureByUserId).not.toHaveBeenCalled();
    expect(cart.totalItems).toBe(5);
    expect(cart.totalAmount).toBe("30.70");
    expect(cart.items[0].subtotal).toBe("30.30");
    expect(cart.items[0].availabilityStatus).toBe("AVAILABLE");
    expect(cart.items[1].availabilityStatus).toBe("INSUFFICIENT_STOCK");
    expect(cart.items[1].isPurchasable).toBe(false);
  });

  it("marks unavailable products clearly when reading cart", async () => {
    repo.findCartStructureByUserId.mockResolvedValue({
      id: "cart-1",
      userId: "user-1",
      items: [{ id: "ci-1", productId: "prod-gone", quantity: 1 }],
    });
    repo.findProductsForCart.mockResolvedValue([
      makeProduct({ id: "prod-gone", status: "ARCHIVED" }),
    ]);

    const cart = await service.getCart("user-1");
    expect(cart.items[0].availabilityStatus).toBe("UNAVAILABLE");
    expect(cart.items[0].isPurchasable).toBe(false);
  });

  it("throws 404 when adding a nonexistent product", async () => {
    repo.findProductForCart.mockResolvedValue(null);

    await expect(
      service.addItem("user-1", { productId: "missing", quantity: 1 }),
    ).rejects.toMatchObject({
      statusCode: 404,
      message: CART_ERROR_MESSAGES.PRODUCT_NOT_FOUND,
    });
  });

  it("throws 400 when adding an inactive product", async () => {
    repo.findProductForCart.mockResolvedValue(
      makeProduct({ status: "DRAFT" }),
    );

    await expect(
      service.addItem("user-1", { productId: "prod-1", quantity: 1 }),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: CART_ERROR_MESSAGES.PRODUCT_UNAVAILABLE,
    });
  });

  it("throws 400 when adding beyond available stock", async () => {
    repo.findProductForCart.mockResolvedValue(
      makeProduct({ availableStock: 5 }),
    );
    repo.findCartItemByUserAndProduct.mockResolvedValue({
      id: "ci-1",
      cartId: "cart-1",
      quantity: 3,
    });

    await expect(
      service.addItem("user-1", { productId: "prod-1", quantity: 3 }),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: CART_ERROR_MESSAGES.INSUFFICIENT_STOCK,
    });
  });

  it("adds item, increments existing item, and invalidates user cart cache", async () => {
    repo.findProductForCart.mockResolvedValue(
      makeProduct({ price: "50.00", availableStock: 10 }),
    );
    repo.findCartItemByUserAndProduct.mockResolvedValue({
      id: "ci-1",
      cartId: "cart-1",
      quantity: 2,
    });
    repo.upsertCartItem.mockResolvedValue({
      id: "cart-1",
      userId: "user-1",
      items: [{ id: "ci-1", productId: "prod-1", quantity: 5 }],
    });
    repo.findProductsForCart.mockResolvedValue([
      makeProduct({ price: "50.00", availableStock: 10 }),
    ]);

    const cart = await service.addItem("user-1", {
      productId: "prod-1",
      quantity: 3,
    });

    expect(cart.items[0].quantity).toBe(5);
    expect(cart.totalAmount).toBe("250.00");
    expect(cache.invalidateCacheKeys).toHaveBeenCalledWith(
      CACHE_KEYS.cart.user("user-1"),
    );
  });

  it("updates item quantity and invalidates cache", async () => {
    repo.findCartItemByUserAndProduct.mockResolvedValue({
      id: "ci-1",
      cartId: "cart-1",
      quantity: 2,
    });
    repo.findProductForCart.mockResolvedValue(
      makeProduct({ price: "25.00", availableStock: 10 }),
    );
    repo.updateCartItemQuantity.mockResolvedValue({
      id: "cart-1",
      userId: "user-1",
      items: [{ id: "ci-1", productId: "prod-1", quantity: 4 }],
    });
    repo.findProductsForCart.mockResolvedValue([
      makeProduct({ price: "25.00", availableStock: 10 }),
    ]);

    const cart = await service.updateItemQuantity("user-1", "prod-1", {
      quantity: 4,
    });

    expect(cart.totalAmount).toBe("100.00");
    expect(cache.invalidateCacheKeys).toHaveBeenCalledWith(
      CACHE_KEYS.cart.user("user-1"),
    );
  });

  it("throws 404 when updating or removing a missing cart item", async () => {
    repo.findCartItemByUserAndProduct.mockResolvedValue(null);
    await expect(
      service.updateItemQuantity("user-1", "prod-1", { quantity: 2 }),
    ).rejects.toMatchObject({
      statusCode: 404,
      message: CART_ERROR_MESSAGES.ITEM_NOT_FOUND,
    });

    repo.removeCartItem.mockResolvedValue(null);
    await expect(service.removeItem("user-1", "prod-1")).rejects.toMatchObject({
      statusCode: 404,
      message: CART_ERROR_MESSAGES.ITEM_NOT_FOUND,
    });
  });

  it("clears cart gracefully and invalidates cache", async () => {
    repo.clearCart.mockResolvedValue("cart-1");

    await service.clearCart("user-1");
    expect(cache.invalidateCacheKeys).toHaveBeenCalledWith(
      CACHE_KEYS.cart.user("user-1"),
    );
  });
});
