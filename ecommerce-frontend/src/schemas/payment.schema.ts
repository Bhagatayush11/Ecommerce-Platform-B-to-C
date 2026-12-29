import { z } from "zod";
import {
  PAYMENT_CONSTANTS,
  PAYMENT_PROVIDER_VALUES,
} from "../constants/payment.constants";
import type { PaymentProviderCode } from "../types/payment";

const providerEnum = z.enum(
  PAYMENT_PROVIDER_VALUES as unknown as [
    PaymentProviderCode,
    ...PaymentProviderCode[],
  ],
);

export const createPaymentFormSchema = z.object({
  orderId: z.string().trim().min(1, "Order ID is required."),
  provider: providerEnum,
});

export const verifyPaymentPayloadSchema = z.object({
  providerOrderId: z.string().trim().min(1).max(150).optional(),
  providerPaymentId: z.string().trim().min(1).max(150).optional(),
  providerSessionId: z.string().trim().min(1).max(200).optional(),
  signature: z.string().trim().min(1).max(500).optional(),
});

export function buildInitiateRefundSchema(maxRefundableAmount: number) {
  return z.object({
    amount: z
      .string()
      .trim()
      .regex(/^\d+(?:\.\d{1,3})?$/, "Enter a valid positive amount.")
      .refine((value) => {
        const numeric = Number(value);
        return Number.isFinite(numeric) && numeric > 0;
      }, "Refund amount must be greater than zero.")
      .refine((value) => {
        const numeric = Number(value);
        return numeric <= maxRefundableAmount + 1e-9;
      }, "Refund amount cannot exceed the remaining refundable amount."),
    reason: z
      .string()
      .trim()
      .max(
        PAYMENT_CONSTANTS.REASON_MAX_LENGTH,
        `Reason cannot exceed ${PAYMENT_CONSTANTS.REASON_MAX_LENGTH} characters.`,
      )
      .optional(),
  });
}
