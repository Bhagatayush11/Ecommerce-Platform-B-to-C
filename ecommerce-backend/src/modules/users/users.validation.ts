import { z } from "zod";
 
export const updateProfileSchema = z.object({
  firstName: z.string().trim().min(2).max(100).optional(),
  lastName: z.string().trim().max(100).optional(),
  phone: z.string().trim().min(10).max(20).optional(),
  avatarUrl: z.string().url().nullable().optional(),
}).strict();
 
export const createAddressSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  phone: z.string().trim().min(10).max(20),
  addressLine1: z.string().trim().min(5).max(255),
  addressLine2: z.string().trim().max(255).optional(),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  country: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(4).max(20),
  type: z.enum(["HOME", "WORK", "OTHER"]).default("HOME"),
  isDefault: z.boolean().default(false),
}).strict();
 
export const updateAddressSchema =
  createAddressSchema.partial();
 
export type UpdateProfileInput =
  z.infer<typeof updateProfileSchema>;
 
export type CreateAddressInput =
  z.infer<typeof createAddressSchema>;
 
export type UpdateAddressInput =
  z.infer<typeof updateAddressSchema>;