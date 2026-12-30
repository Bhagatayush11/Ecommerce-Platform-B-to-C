import { z } from "zod";
import {
  APP_CONSTANTS,
  CART_ERROR_MESSAGES,
  VALIDATION_LIMITS,
} from "../../common/constants";

const quantitySchema = z
  .number()
  .int(CART_ERROR_MESSAGES.INVALID_QUANTITY)
  .positive(CART_ERROR_MESSAGES.INVALID_QUANTITY)
  .max(
    APP_CONSTANTS.CART_MAX_ITEM_QUANTITY,
    CART_ERROR_MESSAGES.MAX_QUANTITY_EXCEEDED,
  );

export const cartProductParamsSchema = z.object({
  productId: z
    .string()
    .trim()
    .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
    .max(VALIDATION_LIMITS.ID_MAX_LENGTH),
});

export const addCartItemSchema = z
  .object({
    productId: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.ID_MAX_LENGTH),
    variantId: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.ID_MAX_LENGTH)
      .optional(),
    quantity: quantitySchema,
  })
  .strict();

export const updateCartItemSchema = z
  .object({
    quantity: quantitySchema,
  })
  .strict();

export type CartProductParams = z.infer<typeof cartProductParamsSchema>;
export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
