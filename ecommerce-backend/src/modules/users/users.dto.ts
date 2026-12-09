import {
  UserStatus,
  AddressType,
  AuthTokenType,
} from "../../../generated/prisma";
import { z } from "zod";
import {
  createUserSchema,
  updateProfileSchema,
  loginUserSchema,
  createAddressSchema,
  updateAddressSchema,
} from "./users.validation";

export type CreateUserDTO = z.infer<typeof createUserSchema>;
export type UpdateUserDTO = z.infer<typeof updateProfileSchema>;
export type UpdateProfileDTO = z.infer<typeof updateProfileSchema>;
export type LoginUserDTO = z.infer<typeof loginUserSchema>;
export type CreateAddressDTO = z.infer<typeof createAddressSchema>;
export type UpdateAddressDTO = z.infer<typeof updateAddressSchema>;

export interface UserResponseDTO {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
  phone: string | null;
  status: UserStatus;
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserProfileDTO {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
}

export interface AddressResponseDTO {
  id: string;
  userId: string;
  type: AddressType;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}
export interface AuthTokenResponseDTO {
  id: string;
  userId: string;
  type: AuthTokenType;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}
export interface PermissionResponseDTO {
  id: string;
  key: string;
  description: string | null;
}
export interface RoleResponseDTO {
  id: string;
  name: string;
  description: string | null;
  permissions?: PermissionResponseDTO[];
}
export interface UserRoleResponseDTO {
  userId: string;
  roleId: string;
  assignedAt: Date;
  role?: RoleResponseDTO;
}
export interface UserWithAddressesDTO extends UserResponseDTO {
  addresses: AddressResponseDTO[];
}
export interface UserWithRolesDTO extends UserResponseDTO {
  roles: UserRoleResponseDTO[];
}
export interface CompleteUserDTO extends UserResponseDTO {
  addresses: AddressResponseDTO[];
  roles: UserRoleResponseDTO[];
}
