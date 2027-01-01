import type { UserStatus } from "../../../generated/prisma";
import {
  toAddressResponseDTO,
  type AddressResponseDTO,
} from "../users/users.dto";

export interface AdminPermissionDTO {
  id: string;
  key: string;
  description: string | null;
}

export interface AdminRoleDTO {
  id: string;
  name: string;
  description: string | null;
  permissions: AdminPermissionDTO[];
}

export interface AdminUserDTO {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
  phone: string | null;
  status: UserStatus;
  emailVerified: boolean;
  emailVerifiedAt: Date | null;
  phoneVerified: boolean;
  phoneVerifiedAt: Date | null;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
  roles: { assignedAt: Date; role: AdminRoleDTO }[];
}

export interface AdminUserListDTO {
  data: AdminUserDTO[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminUserDetailsDTO extends AdminUserDTO {
  addresses: AddressResponseDTO[];
}

type AdminSource = Omit<
  AdminUserDTO,
  "roles" | "emailVerified" | "phoneVerified"
> & {
  emailVerified?: boolean;
  phoneVerified?: boolean;
  roles: {
    assignedAt: Date;
    role: {
      id: string;
      name: string;
      description: string | null;
      permissions: { permission: AdminPermissionDTO }[];
    };
  }[];
};

type AdminUserDetailsSource = AdminSource & {
  addresses: AddressResponseDTO[];
};

export function toAdminUserDetailsDTO(
  user: AdminUserDetailsSource,
): AdminUserDetailsDTO {
  return {
    ...toAdminUserDTO(user),
    addresses: user.addresses.map(toAddressResponseDTO),
  };
}

export function toAdminUserDTO(user: AdminSource): AdminUserDTO {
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
    roles: user.roles.map(({ assignedAt, role }) => ({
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