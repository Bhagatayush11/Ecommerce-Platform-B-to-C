import { z } from "zod";

const MONEY_PATTERN = /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function moneyInCents(value: string) {
  const [whole = "0", fraction = ""] = value.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

export const adminProductSchema = z
  .object({
    name: z.string().trim().min(1, "Enter a product name.").max(200),
    slug: z
      .string()
      .trim()
      .max(200)
      .refine(
        (value) => value === "" || SLUG_PATTERN.test(value),
        "Use lowercase letters, numbers, and hyphens for the slug.",
      ),
    sku: z
      .string()
      .trim()
      .min(1, "Enter a SKU.")
      .max(100)
      .regex(
        /^[A-Za-z0-9][A-Za-z0-9._-]*$/,
        "Use letters, numbers, dots, underscores, or hyphens.",
      ),
    description: z.string().trim().max(10000),
    shortDescription: z.string().trim().max(500),
    brand: z.string().trim().max(100),
    price: z
      .string()
      .trim()
      .regex(MONEY_PATTERN, "Enter a valid price with up to two decimals."),
    compareAtPrice: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || MONEY_PATTERN.test(value),
        "Enter a valid price with up to two decimals.",
      ),
    categoryId: z
      .string()
      .regex(/^[1-9]\d*$/, "Choose a product category."),
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]),
    isFeatured: z.boolean(),
  })
  .refine(
    ({ compareAtPrice, price }) =>
      compareAtPrice === "" ||
      !MONEY_PATTERN.test(price) ||
      !MONEY_PATTERN.test(compareAtPrice) ||
      moneyInCents(compareAtPrice) >= moneyInCents(price),
    {
      message: "Compare-at price must be greater than or equal to price.",
      path: ["compareAtPrice"],
    },
  );

export type AdminProductFormValues = z.infer<typeof adminProductSchema>;
