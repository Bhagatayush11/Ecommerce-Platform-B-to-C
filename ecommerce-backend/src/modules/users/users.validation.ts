import { z } from "zod";
import { AddressType } from "../../../generated/prisma";
import { APP_CONSTANTS } from "../../common/constants";

export const updateProfileSchema = z
  .object({
    firstName: z.string().trim().min(2).max(100).optional(),
    lastName: z.string().trim().max(100).nullable().optional(),
    phone: z.string().trim().min(10).max(20).nullable().optional(),
    avatarUrl: z.string().url().max(500).nullable().optional(),
  })
  .strict();

export const baseAddressSchema = z
  .object({
    type: z.nativeEnum(AddressType),
    fullName: z.string().trim().min(2).max(150),
    phone: z.string().trim().min(10).max(20),
    addressLine1: z.string().trim().min(5).max(255),
    addressLine2: z.string().trim().max(255).nullable().optional(),
    landmark: z.string().trim().max(150).nullable().optional(),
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
    country: z.string().trim().min(2).max(100).default(APP_CONSTANTS.DEFAULT_COUNTRY),
    isDefault: z.boolean().default(false),
  })
  .strict();

export const updateAddressSchema = baseAddressSchema.partial().strict();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type CreateAddressInput = z.infer<typeof createAddressSchema>;
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;

export const addressParamsSchema = z
  .object({
    addressId: z.string().trim().min(1).max(30),
  })
  .strict();

export type AddressParams = z.infer<typeof addressParamsSchema>;
