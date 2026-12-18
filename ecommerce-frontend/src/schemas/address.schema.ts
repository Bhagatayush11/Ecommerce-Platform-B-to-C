import { z } from "zod";

export const addressFormSchema = z.object({
  type: z.enum(["HOME", "WORK", "OTHER"]),
  fullName: z.string().trim().min(2).max(150),
  phone: z.string().trim().min(10).max(20),
  addressLine1: z.string().trim().min(5).max(255),
  addressLine2: z.string().trim().max(255),
  landmark: z.string().trim().max(150),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  country: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(4).max(20),
  isDefault: z.boolean(),
});

export type AddressFormValues = z.infer<typeof addressFormSchema>;
