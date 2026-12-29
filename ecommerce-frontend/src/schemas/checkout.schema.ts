import { z } from "zod";
import { CART_CONSTANTS } from "../constants/cart.constants";
import { PAYMENT_PROVIDER_VALUES } from "../constants/payment.constants";
import type { PaymentProviderCode } from "../types/payment";

export const checkoutFormSchema = z.object({
  shippingAddressId: z
    .string()
    .trim()
    .min(1, "Please select a shipping address."),
  billingAddressId: z.string().trim().optional(),
  notes: z
    .string()
    .trim()
    .max(
      CART_CONSTANTS.ORDER_NOTES_MAX_LENGTH,
      `Notes cannot exceed ${CART_CONSTANTS.ORDER_NOTES_MAX_LENGTH} characters.`,
    )
    .optional(),
  provider: z.enum(
    PAYMENT_PROVIDER_VALUES as unknown as [
      PaymentProviderCode,
      ...PaymentProviderCode[],
    ],
    { message: "Please select a payment method." },
  ),
});

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;
