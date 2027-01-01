import type { AddressType, UserStatus } from "../../../generated/prisma";

export type UserStatusDTO = UserStatus;
export type AddressTypeDTO = AddressType;

export interface UserResponseDTO {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
  phone: string | null;
  status: UserStatusDTO;
  emailVerified: boolean;
  emailVerifiedAt: Date | null;
  phoneVerified: boolean;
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
  emailVerified: boolean;
  emailVerifiedAt: Date | null;
  phoneVerified: boolean;
  phoneVerifiedAt: Date | null;
}

export interface AddressResponseDTO {
  id: string;
  type: AddressTypeDTO;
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

export interface PermissionResponseDTO {
  id: string;
  key: string;
  description: string | null;
}

export interface RoleResponseDTO {
  id: string;
  name: string;
  description: string | null;
  permissions: PermissionResponseDTO[];
}

export interface UserRoleResponseDTO {
  userId: string;
  roleId: string;
  assignedAt: Date;
  role: RoleResponseDTO;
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

interface CompleteUserSource extends UserResponseDTO {
  addresses: AddressResponseDTO[];
  roles: {
    userId: string;
    roleId: string;
    assignedAt: Date;
    role: {
      id: string;
      name: string;
      description: string | null;
      permissions: { permission: PermissionResponseDTO }[];
    };
  }[];
}

export function toUserResponseDTO(
  user: Omit<UserResponseDTO, "emailVerified" | "phoneVerified"> & {
    emailVerified?: boolean;
    phoneVerified?: boolean;
  },
): UserResponseDTO {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone,
    status: user.status,
    emailVerified: Boolean(user.emailVerified ?? user.emailVerifiedAt),
    emailVerifiedAt: user.emailVerifiedAt,
    phoneVerified: Boolean(user.phoneVerified ?? user.phoneVerifiedAt),
    phoneVerifiedAt: user.phoneVerifiedAt,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function toAddressResponseDTO(
  address: AddressResponseDTO,
): AddressResponseDTO {
  return {
    id: address.id,
    type: address.type,
    fullName: address.fullName,
    phone: address.phone,
    addressLine1: address.addressLine1,
    addressLine2: address.addressLine2,
    landmark: address.landmark,
    city: address.city,
    state: address.state,
    country: address.country,
    postalCode: address.postalCode,
    isDefault: address.isDefault,
    createdAt: address.createdAt,
    updatedAt: address.updatedAt,
  };
}

export function toCompleteUserDTO(
  user: CompleteUserSource,
): CompleteUserDTO {
  return {
    ...toUserResponseDTO(user),
    addresses: user.addresses.map(toAddressResponseDTO),
    roles: user.roles.map(({ userId, roleId, assignedAt, role }) => ({
      userId,
      roleId,
      assignedAt,
      role: {
        id: role.id,
        name: role.name,
        description: role.description,
        permissions: role.permissions.map(({ permission }) => ({
          id: permission.id,
          key: permission.key,
          description: permission.description,
        })),
      },
    })),
  };
}
