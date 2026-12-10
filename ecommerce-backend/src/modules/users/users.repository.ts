import {
  Prisma,
  PrismaClient,
  UserStatus,
} from "../../../generated/prisma";
import { ROLES } from "../../common/constants/roles";
import { CreateUserDTO, UserAuthIdentifier } from "./users.dto";
import {
  addressSafeSelect,
  completeUserSelect,
  userAuthSelect,
  userAuthorizationSelect,
  userSafeSelect,
} from "./user.select";

export class UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  create(data: CreateUserDTO) {
    return this.prisma.$transaction((tx) =>
      tx.user.create({
        data: {
          ...data,
          roles: {
            create: {
              role: {
                connectOrCreate: {
                  where: { name: ROLES.CUSTOMER },
                  create: {
                    name: ROLES.CUSTOMER,
                    description: "Default shopping customer",
                  },
                },
              },
            },
          },
        },
        select: userSafeSelect,
      }),
    );
  }

  async findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: userSafeSelect,
    });
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      select: userSafeSelect,
    });
  }

  async findByPhone(phone: string) {
    return this.prisma.user.findUnique({
      where: { phone },
      select: userSafeSelect,
    });
  }

  async findForAuth(identifier: UserAuthIdentifier) {
    const where =
      "email" in identifier
        ? { email: identifier.email }
        : { phone: identifier.phone };

    return this.prisma.user.findFirst({
      where,
      select: userAuthSelect,
    });
  }

  async findCompleteById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: completeUserSelect,
    });
  }

  findAuthorizationById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: userAuthorizationSelect,
    });
  }

  async findCompleteByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      select: completeUserSelect,
    });
  }

  async updateProfile(id: string, data: Prisma.UserUpdateInput) {
    return this.prisma.$transaction((tx) =>
      tx.user.update({
        where: { id },
        data,
        select: userSafeSelect,
      }),
    );
  }

  async updateStatus(id: string, status: UserStatus) {
    return this.prisma.$transaction((tx) =>
      tx.user.update({
        where: { id },
        data: { status },
        select: userSafeSelect,
      }),
    );
  }

  async findAddressesByUserId(userId: string) {
    return this.prisma.address.findMany({
      where: { userId },
      select: addressSafeSelect,
      orderBy: { createdAt: "desc" },
    });
  }

  async findAddressById(id: string, userId: string) {
    return this.prisma.address.findFirst({
      where: { id, userId },
      select: addressSafeSelect,
    });
  }

  async createAddress(
    userId: string,
    data: Prisma.AddressUncheckedCreateInput,
  ) {
    return this.prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.create({
        data: { ...data, userId },
        select: addressSafeSelect,
      });
    });
  }

  async updateAddress(
    id: string,
    userId: string,
    data: Prisma.AddressUncheckedUpdateInput,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.address.findFirst({
        where: { id, userId },
        select: { id: true },
      });
      if (!existing) {
        return null;
      }

      if (data.isDefault === true) {
        await tx.address.updateMany({
          where: { userId, isDefault: true, id: { not: id } },
          data: { isDefault: false },
        });
      }

      return tx.address.update({
        where: { id },
        data,
        select: addressSafeSelect,
      });
    });
  }

  async deleteAddress(id: string, userId: string) {
    return this.prisma.$transaction(async (tx) =>
      tx.address.deleteMany({
        where: { id, userId },
      }),
    );
  }
}
