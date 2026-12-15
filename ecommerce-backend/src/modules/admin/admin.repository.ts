import {
  Prisma,
  PrismaClient,
  UserStatus,
  AuthTokenType,
} from "../../../generated/prisma";
import { ROLES } from "../../common/constants";
import { hashIdentifier } from "../../common/utils/hash";
import { adminSafeSelect } from "./admin.select";
import {
  ListUsersInput,
  UpdateAdminProfileInput,
} from "./admin.validation";

export class AdminRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findAdminById(id: string) {
    return this.prisma.user.findFirst({
      where: { id, roles: { some: { role: { name: ROLES.ADMIN } } } },
      select: adminSafeSelect,
    });
  }

  findUserById(id: string) {
    return this.prisma.user.findFirst({
      where: {
        id,
        roles: { some: { role: { name: ROLES.USER } } },
        NOT: { roles: { some: { role: { name: ROLES.ADMIN } } } },
      },
      select: adminSafeSelect,
    });
  }

  async findUsers(filters: ListUsersInput) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const where: Prisma.UserWhereInput = {
      roles: { some: { role: { name: ROLES.USER } } },
      NOT: { roles: { some: { role: { name: ROLES.ADMIN } } } },
    };
    if (filters.status) where.status = filters.status;
    if (filters.search) {
      where.OR = [
        { firstName: { contains: filters.search } },
        { lastName: { contains: filters.search } },
        { email: { contains: filters.search } },
        { phone: { contains: filters.search } },
      ];
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: adminSafeSelect,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { data, total };
  }

  update(id: string, data: UpdateAdminProfileInput) {
    const updateData: Prisma.UserUpdateInput = { ...data };
    if ("phone" in data && data.phone !== undefined) {
      updateData.phoneHash = data.phone ? hashIdentifier(data.phone) : "";
    }
    return this.prisma.$transaction((tx) =>
      tx.user.update({
        where: { id },
        data: updateData,
        select: adminSafeSelect,
      }),
    );
  }

  updateStatus(id: string, status: UserStatus) {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: { status },
        select: adminSafeSelect,
      });
      if (status === UserStatus.INACTIVE) {
        await tx.authToken.updateMany({
          where: {
            userId: id,
            type: AuthTokenType.REFRESH_TOKEN,
            revokedAt: null,
          },
          data: { revokedAt: new Date() },
        });
      }
      return user;
    });
  }

}
