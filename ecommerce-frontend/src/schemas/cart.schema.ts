import { z } from "zod";
import { CART_CONSTANTS } from "../constants/cart.constants";

const quantitySchema = z
  .number()
  .int("Quantity must be a whole number.")
  .min(
    CART_CONSTANTS.MIN_ITEM_QUANTITY,
    `Quantity must be at least ${CART_CONSTANTS.MIN_ITEM_QUANTITY}.`,
  )
  .max(
    CART_CONSTANTS.MAX_ITEM_QUANTITY,
    `Quantity cannot exceed ${CART_CONSTANTS.MAX_ITEM_QUANTITY} per item.`,
  );

const idSchema = z
  .string()
  .trim()
  .min(1, "A valid identifier is required.")
  .max(CART_CONSTANTS.ID_MAX_LENGTH);

export const addCartItemSchema = z
  .object({
    productId: idSchema,
    quantity: quantitySchema,
  })
  .strict();

export const updateCartItemSchema = z
  .object({
    quantity: quantitySchema,
  })
  .strict();

export const createOrderSchema = z
  .object({
    shippingAddressId: idSchema.min(1, "Select a shipping address."),
    billingAddressId: idSchema.optional(),
    notes: z
      .string()
      .trim()
      .max(
        CART_CONSTANTS.ORDER_NOTES_MAX_LENGTH,
        `Order notes cannot exceed ${CART_CONSTANTS.ORDER_NOTES_MAX_LENGTH} characters.`,
      )
      .optional(),
    idempotencyKey: z
      .string()
      .trim()
      .min(1)
      .max(CART_CONSTANTS.ORDER_IDEMPOTENCY_KEY_MAX_LENGTH)
      .optional(),
  })
  .strict();

export type AddCartItemFormValues = z.infer<typeof addCartItemSchema>;
export type UpdateCartItemFormValues = z.infer<typeof updateCartItemSchema>;
export type CreateOrderFormValues = z.infer<typeof createOrderSchema>;
