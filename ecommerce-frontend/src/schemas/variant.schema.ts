import { z } from "zod";

const MONEY_PATTERN = /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/;
const SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const COLOR_HEX_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export const attributeFormSchema = z.object({
  name: z.string().trim().min(1, "Enter an attribute name.").max(100),
});

export const attributeValueFormSchema = z.object({
  value: z.string().trim().min(1, "Enter an attribute value.").max(100),
  colorHex: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || COLOR_HEX_PATTERN.test(v),
      "Use a valid hex colour like #10B981.",
    ),
});

export const variantDraftRowSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(1, "SKU is required.")
    .max(100)
    .regex(SKU_PATTERN, "Use letters, numbers, dots, underscores, or hyphens."),
  price: z
    .string()
    .trim()
    .regex(MONEY_PATTERN, "Enter a valid price."),
  compareAtPrice: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || MONEY_PATTERN.test(v),
      "Enter a valid compare-at price.",
    ),
  initialStock: z.number().int().min(0),
});

export type AttributeFormValues = z.infer<typeof attributeFormSchema>;
export type AttributeValueFormValues = z.infer<typeof attributeValueFormSchema>;
