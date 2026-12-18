import { z } from "zod";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const urlSchema = z.string().url();

export const adminCategorySchema = z.object({
  name: z.string().trim().min(1, "Enter a category name.").max(100),
  slug: z
    .string()
    .trim()
    .max(120)
    .refine(
      (value) => value === "" || SLUG_PATTERN.test(value),
      "Use lowercase letters, numbers, and hyphens for the slug.",
    ),
  description: z.string().trim().max(5000),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (value) => value === "" || urlSchema.safeParse(value).success,
      "Enter a valid image URL.",
    ),
  parentId: z
    .string()
    .refine(
      (value) => value === "" || /^[1-9]\d*$/.test(value),
      "Choose a valid parent category.",
    ),
  isActive: z.boolean(),
});

export type AdminCategoryFormValues = z.infer<typeof adminCategorySchema>;
