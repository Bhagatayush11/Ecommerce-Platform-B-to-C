import {
  Prisma,
  PrismaClient,
  UserStatus,
} from "../../../generated/prisma";
import { userSafeSelect } from "../users/user.select";

export class AuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findExistingUser(email: string, phone?: string | null) {
    return this.prisma.user.findFirst({
      where: {
        OR: [{ email }, ...(phone ? [{ phone }] : [])],
      },
      select: { id: true },
    });
  }

  createUser(data: Prisma.UserCreateInput) {
    return this.prisma.$transaction((tx) =>
      tx.user.create({
        data,
        select: userSafeSelect,
      }),
    );
  }

  findActiveUserByEmail(email: string) {
    return this.prisma.user.findFirst({
      where: { email, status: UserStatus.ACTIVE },
      select: {
        ...userSafeSelect,
        passwordHash: true,
        emailHash: true,
        phoneHash: true,
      },
    });
  }

  findActiveUserByPhone(phone: string) {
    return this.prisma.user.findFirst({
      where: { phone, status: UserStatus.ACTIVE },
      select: {
        ...userSafeSelect,
        passwordHash: true,
        emailHash: true,
        phoneHash: true,
      },
    });
  }
}