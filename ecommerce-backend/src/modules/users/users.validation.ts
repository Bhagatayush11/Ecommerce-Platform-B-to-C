import { z } from "zod";
import { AddressType } from "../../../generated/prisma";
import {
  APP_CONSTANTS,
  VALIDATION_LIMITS,
} from "../../common/constants";

export const updateProfileSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.FIRST_NAME_MIN_LENGTH)
      .max(VALIDATION_LIMITS.FIRST_NAME_MAX_LENGTH)
      .optional(),
    lastName: z
      .string()
      .trim()
      .max(VALIDATION_LIMITS.LAST_NAME_MAX_LENGTH)
      .nullable()
      .optional(),
    phone: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.PHONE_MIN_LENGTH)
      .max(VALIDATION_LIMITS.PHONE_MAX_LENGTH)
      .nullable()
      .optional(),
    avatarUrl: z
      .string()
      .url()
      .max(VALIDATION_LIMITS.AVATAR_URL_MAX_LENGTH)
      .nullable()
      .optional(),
  })
  .strict();

export const baseAddressSchema = z
  .object({
    type: z.nativeEnum(AddressType),
    fullName: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.ADDRESS_NAME_MIN_LENGTH)
      .max(VALIDATION_LIMITS.ADDRESS_NAME_MAX_LENGTH),
    phone: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.PHONE_MIN_LENGTH)
      .max(VALIDATION_LIMITS.PHONE_MAX_LENGTH),
    addressLine1: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.ADDRESS_LINE_MIN_LENGTH)
      .max(VALIDATION_LIMITS.ADDRESS_LINE_MAX_LENGTH),
    addressLine2: z
      .string()
      .trim()
      .max(VALIDATION_LIMITS.ADDRESS_LINE_MAX_LENGTH)
      .nullable()
      .optional(),
    landmark: z
      .string()
      .trim()
      .max(VALIDATION_LIMITS.LANDMARK_MAX_LENGTH)
      .nullable()
      .optional(),
    city: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.LOCALITY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.LOCALITY_MAX_LENGTH),
    state: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.LOCALITY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.LOCALITY_MAX_LENGTH),
    country: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.COUNTRY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.COUNTRY_MAX_LENGTH),
    postalCode: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.POSTAL_CODE_MIN_LENGTH)
      .max(VALIDATION_LIMITS.POSTAL_CODE_MAX_LENGTH),
    isDefault: z.boolean(),
  })
  .strict();

export const createAddressSchema = baseAddressSchema
  .extend({
    type: z.nativeEnum(AddressType).default(AddressType.HOME),
    country: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.COUNTRY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.COUNTRY_MAX_LENGTH)
      .default(APP_CONSTANTS.DEFAULT_COUNTRY),
    isDefault: z.boolean().default(APP_CONSTANTS.DEFAULT_ADDRESS_IS_DEFAULT),
  })
  .strict();

export const updateAddressSchema = baseAddressSchema.partial().strict();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type CreateAddressInput = z.infer<typeof createAddressSchema>;
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;

export const addressParamsSchema = z
  .object({
    addressId: z
      .string()
      .trim()
      .min(VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH)
      .max(VALIDATION_LIMITS.ID_MAX_LENGTH),
  })
  .strict();

export type AddressParams = z.infer<typeof addressParamsSchema>;
