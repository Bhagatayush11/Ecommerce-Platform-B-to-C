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
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;
