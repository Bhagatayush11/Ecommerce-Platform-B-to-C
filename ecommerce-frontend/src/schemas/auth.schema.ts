import { z } from "zod";

const emailSchema = z.string().trim().email().max(191).toLowerCase();
const passwordSchema = z.string().min(8).max(255);
const phoneSchema = z
  .string()
  .trim()
  .max(20)
  .refine((value) => value.length === 0 || value.length >= 10, {
    message: "Enter a phone number with at least 10 characters.",
  });

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Enter your email address or phone number.")
    .max(191)
    .refine(
      (value) =>
        value.includes("@")
          ? emailSchema.safeParse(value).success
          : value.length >= 10 && value.length <= 20,
      "Enter a valid email address or phone number.",
    ),
  password: z.string().min(1, "Enter your password.").max(255),
});

export const registerSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(2, "First name must be at least 2 characters.")
      .max(100),
    lastName: z.string().trim().max(100),
    email: emailSchema,
    phone: phoneSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const otpSchema = z.object({
  otp: z
    .string()
    .trim()
    .regex(/^\d{4,10}$/, "Enter the numeric verification code."),
});

export const phoneVerificationSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(10, "Enter a valid phone number with at least 10 digits.")
    .max(20, "Phone number is too long."),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type OtpFormValues = z.infer<typeof otpSchema>;
export type PhoneVerificationFormValues = z.infer<
  typeof phoneVerificationSchema
>;
