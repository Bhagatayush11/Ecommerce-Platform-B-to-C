import { describe, expect, it } from "vitest";
import { APP_CONSTANTS } from "../../../src/common/constants";
import {
  addCartItemSchema,
  cartProductParamsSchema,
  updateCartItemSchema,
} from "../../../src/modules/cart/cart.validation";

describe("Cart validation schemas", () => {
  it("validates productId route param", () => {
    expect(cartProductParamsSchema.safeParse({ productId: "prod-1" }).success).toBe(true);
    expect(cartProductParamsSchema.safeParse({ productId: "" }).success).toBe(false);
    expect(cartProductParamsSchema.safeParse({ productId: "a".repeat(31) }).success).toBe(false);
  });

  it("validates addCartItemSchema strictly and rejects price/userId fields", () => {
    expect(addCartItemSchema.safeParse({ productId: "prod-1", quantity: 2 }).success).toBe(true);
    expect(addCartItemSchema.safeParse({ productId: "prod-1", quantity: 0 }).success).toBe(false);
    expect(addCartItemSchema.safeParse({ productId: "prod-1", quantity: -1 }).success).toBe(false);
    expect(addCartItemSchema.safeParse({ productId: "prod-1", quantity: 1.5 }).success).toBe(false);
    expect(
      addCartItemSchema.safeParse({
        productId: "prod-1",
        quantity: APP_CONSTANTS.CART_MAX_ITEM_QUANTITY + 1,
      }).success,
    ).toBe(false);
    expect(
      addCartItemSchema.safeParse({
        productId: "prod-1",
        quantity: 2,
        price: "0.01",
      }).success,
    ).toBe(false);
    expect(
      addCartItemSchema.safeParse({
        productId: "prod-1",
        quantity: 2,
        userId: "other-user",
      }).success,
    ).toBe(false);
  });

  it("validates updateCartItemSchema strictly", () => {
    expect(updateCartItemSchema.safeParse({ quantity: 4 }).success).toBe(true);
    expect(updateCartItemSchema.safeParse({ quantity: 0 }).success).toBe(false);
    expect(updateCartItemSchema.safeParse({ quantity: -3 }).success).toBe(false);
    expect(
      updateCartItemSchema.safeParse({ quantity: 4, price: "1.00" }).success,
    ).toBe(false);
  });
});
