import { z } from "zod";
import { INVENTORY_REASON_MAX_LENGTH } from "../constants/inventory.constants";

export const addStockFormSchema = z.object({
  quantity: z
    .number({ message: "Enter a valid number." })
    .int("Quantity must be a whole number.")
    .positive("Quantity must be greater than 0."),
  reason: z
    .string()
    .trim()
    .max(
      INVENTORY_REASON_MAX_LENGTH,
      `Reason must be at most ${INVENTORY_REASON_MAX_LENGTH} characters.`,
    )
    .optional(),
  lowStockThreshold: z
    .number({ message: "Enter a valid number." })
    .int("Threshold must be a whole number.")
    .min(0, "Threshold cannot be negative.")
    .optional(),
});

export const removeStockFormSchema = z.object({
  quantity: z
    .number({ message: "Enter a valid number." })
    .int("Quantity must be a whole number.")
    .positive("Quantity must be greater than 0."),
  reason: z
    .string()
    .trim()
    .min(1, "Please provide a reason for removing stock.")
    .max(
      INVENTORY_REASON_MAX_LENGTH,
      `Reason must be at most ${INVENTORY_REASON_MAX_LENGTH} characters.`,
    ),
});

export const adjustStockFormSchema = z.object({
  adjustment: z
    .number({ message: "Enter a valid number." })
    .int("Adjustment must be a whole number.")
    .refine((value) => value !== 0, "Adjustment cannot be 0."),
  reason: z
    .string()
    .trim()
    .min(1, "Please provide a reason for adjusting stock.")
    .max(
      INVENTORY_REASON_MAX_LENGTH,
      `Reason must be at most ${INVENTORY_REASON_MAX_LENGTH} characters.`,
    ),
  lowStockThreshold: z
    .number({ message: "Enter a valid number." })
    .int("Threshold must be a whole number.")
    .min(0, "Threshold cannot be negative.")
    .optional(),
});

export type AddStockFormValues = z.infer<typeof addStockFormSchema>;
export type RemoveStockFormValues = z.infer<typeof removeStockFormSchema>;
export type AdjustStockFormValues = z.infer<typeof adjustStockFormSchema>;
