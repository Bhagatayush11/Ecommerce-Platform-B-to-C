import { z } from "zod";
import { AddressType } from "../../../generated/prisma";

export const createUserSchema = z
  .object({
    firstName: z.string().trim().min(2).max(100),
    lastName: z.string().trim().max(100).nullable().optional(),
    email: z.string().trim().email().max(191).toLowerCase(),
    phone: z.string().trim().min(10).max(20).nullable().optional(),
    password: z.string().min(8).max(255),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    firstName: z.string().trim().min(2).max(100).optional(),
    lastName: z.string().trim().max(100).nullable().optional(),
    phone: z.string().trim().min(10).max(20).nullable().optional(),
    avatarUrl: z.string().url().max(500).nullable().optional(),
  })
  .strict();

export const loginUserSchema = z
  .object({
    email: z.string().trim().email().max(191).toLowerCase().optional(),
    phone: z.string().trim().min(10).max(20).optional(),
    password: z.string().min(1).max(255),
  })
  .strict()
  .refine((value) => Boolean(value.email) !== Boolean(value.phone), {
    message: "Provide either email or phone, not both",
  });

export const baseAddressSchema = z
  .object({
    type: z.nativeEnum(AddressType),
    fullName: z.string().trim().min(2).max(150),
    phone: z.string().trim().min(10).max(20),
    addressLine1: z.string().trim().min(5).max(255),
    addressLine2: z.string().trim().max(255).nullable().optional(),
    landmark: z.string().trim().max(255).nullable().optional(),
    city: z.string().trim().min(2).max(100),
    state: z.string().trim().min(2).max(100),
    country: z.string().trim().min(2).max(100),
    postalCode: z.string().trim().min(4).max(20),
    isDefault: z.boolean(),
  })
  .strict();

export const createAddressSchema = baseAddressSchema
  .extend({
    type: z.nativeEnum(AddressType).default(AddressType.HOME),
    country: z.string().trim().min(2).max(100).default("India"),
    isDefault: z.boolean().default(false),
  })
  .strict();

export const updateAddressSchema = baseAddressSchema.partial().strict();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type CreateAddressInput = z.infer<typeof createAddressSchema>;
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;
