import { z } from "zod";

const moneyFilter = z
  .string()
  .regex(
    /^(?:|(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?)$/,
    "Enter a valid amount with up to two decimal places.",
  );

function moneyInCents(value: string) {
  const [whole = "0", fraction = ""] = value.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

export const productFiltersSchema = z
  .object({
    search: z.string().max(100, "Search must be 100 characters or fewer."),
    categoryId: z.string().regex(/^(?:|[1-9]\d*)$/, "Choose a valid category."),
    brand: z.string().max(100, "Brand must be 100 characters or fewer."),
    minPrice: moneyFilter,
    maxPrice: moneyFilter,
    isFeatured: z.boolean(),
    sortBy: z.enum(["price", "name", "createdAt", "updatedAt"]),
    sortOrder: z.enum(["asc", "desc"]),
  })
  .refine(
    (values) =>
      !values.minPrice ||
      !values.maxPrice ||
      moneyInCents(values.minPrice) <= moneyInCents(values.maxPrice),
    {
      message: "Minimum price must not exceed maximum price.",
      path: ["minPrice"],
    },
  );

export type ProductFiltersValues = z.infer<typeof productFiltersSchema>;
