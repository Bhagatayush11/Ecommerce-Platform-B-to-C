import { Prisma } from "../../../generated/prisma";

export const userSafeSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  status: true,
  emailVerified: true,
  emailVerifiedAt: true,
  phoneVerified: true,
  phoneVerifiedAt: true,
  avatarUrl: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export const userAuthSelect = {
  ...userSafeSelect,
  passwordHash: true,
  roles: {
    select: {
      role: {
        select: {
          name: true,
        },
      },
    },
  },
} satisfies Prisma.UserSelect;

export type UserForAuth = Prisma.UserGetPayload<{
  select: typeof userAuthSelect;
}>;

export const addressSafeSelect = {
  id: true,
  type: true,
  fullName: true,
  phone: true,
  addressLine1: true,
  addressLine2: true,
  landmark: true,
  city: true,
  state: true,
  country: true,
  postalCode: true,
  isDefault: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.AddressSelect;

export const completeUserSelect = {
  ...userSafeSelect,
  addresses: { select: addressSafeSelect },
  roles: {
    select: {
      userId: true,
      roleId: true,
      assignedAt: true,
      role: {
        select: {
          id: true,
          name: true,
          description: true,
          permissions: {
            select: {
              permission: {
                select: {
                  id: true,
                  key: true,
                  description: true,
                },
              },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.UserSelect;

export const userAuthorizationSelect = {
  id: true,
  status: true,
  roles: {
    select: {
      role: {
        select: {
          name: true,
          permissions: {
            select: {
              permission: { select: { key: true } },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.UserSelect;
