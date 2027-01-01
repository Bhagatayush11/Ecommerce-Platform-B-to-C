import { Prisma } from "../../../generated/prisma";
import { addressSafeSelect } from "../users/user.select";

export const adminSafeSelect = {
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
  roles: {
    select: {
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

export const adminUserDetailsSelect = {
  ...adminSafeSelect,
  addresses: {
    select: addressSafeSelect,
    orderBy: { createdAt: "desc" },
  },
} satisfies Prisma.UserSelect;
