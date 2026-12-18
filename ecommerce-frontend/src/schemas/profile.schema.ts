import { z } from "zod";

export const profileFormSchema = z.object({
  firstName: z.string().trim().min(2).max(100),
  lastName: z.string().trim().max(100),
  phone: z
    .string()
    .trim()
    .max(20)
    .refine((value) => value.length === 0 || value.length >= 10, {
      message: "Enter a phone number with at least 10 characters.",
    }),
  avatarUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (value) => value.length === 0 || z.string().url().safeParse(value).success,
      { message: "Enter a valid image URL or leave this field empty." },
    ),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;
