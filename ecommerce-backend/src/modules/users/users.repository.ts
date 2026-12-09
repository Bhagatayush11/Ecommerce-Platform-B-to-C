import { PrismaClient, Prisma } from "../../../generated/prisma";
import {
  addressSafeSelect,
  completeUserSelect,
  userSafeSelect,
} from "./user.select";

export class UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: Prisma.UserCreateInput) {
    return this.prisma.$transaction((tx) =>
      tx.user.create({
        data,
        select: userSafeSelect,
      }),
    );
  }

  async findForAuth(identifier: { email?: string; phone?: string }) {
    return this.prisma.user.findFirst({
      where: {
        OR: [
          ...(identifier.email ? [{ email: identifier.email }] : []),
          ...(identifier.phone ? [{ phone: identifier.phone }] : []),
        ],
      },
    });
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

  async findCompleteById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: completeUserSelect,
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
