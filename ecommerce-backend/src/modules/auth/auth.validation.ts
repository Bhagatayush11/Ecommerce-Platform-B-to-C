import { z } from "zod";

export const registerSchema = z
  .object({
    firstName: z.string().trim().min(2).max(100),
    lastName: z.string().trim().max(100).nullable().optional(),
    email: z.string().trim().email().max(191).toLowerCase(),
    phone: z.string().trim().min(10).max(20).nullable().optional(),
    password: z.string().min(8).max(255),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email().max(191).toLowerCase().optional(),
    phone: z.string().trim().min(10).max(20).optional(),
    password: z.string().min(1).max(255),
  })
  .strict()
  .refine((value) => Boolean(value.email) !== Boolean(value.phone), {
    message: "Provide either email or phone, not both",
  });

export const refreshTokenSchema = z
  .object({
    refreshToken: z.string().min(1).max(255),
  })
  .strict();

export const logoutSchema = refreshTokenSchema;

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;