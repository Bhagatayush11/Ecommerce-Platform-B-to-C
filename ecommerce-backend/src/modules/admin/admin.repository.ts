import {
  Prisma,
  PrismaClient,
  AuthTokenType,
  UserStatus,
} from "../../../generated/prisma";
import { ROLES, type RoleName } from "../../common/constants";
import { hashIdentifier } from "../../common/utils/hash";
import { adminSafeSelect, adminUserDetailsSelect } from "./admin.select";
import {
  ListUsersInput,
  UpdateAdminProfileInput,
} from "./admin.validation";

export interface CreateAdminUserRecord {
  firstName: string;
  lastName: string | null;
  email: string;
  passwordHash: string;
  emailHash: string;
  role: RoleName;
}

export interface UpdateAdminUserRecord {
  firstName?: string;
  lastName?: string | null;
  email?: string;
  emailHash?: string;
  role?: RoleName;
}

export class AdminRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findAdminById(id: string) {
    return this.prisma.user.findFirst({
      where: { id, roles: { some: { role: { name: ROLES.ADMIN } } } },
      select: adminSafeSelect,
    });
  }

  findUserById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: adminSafeSelect,
    });
  }

  findUserDetailsById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: adminUserDetailsSelect,
    });
  }

  async findUsers(filters: ListUsersInput) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const where: Prisma.UserWhereInput = {
      status: filters.status ?? { not: UserStatus.DELETED },
    };
    if (filters.role === ROLES.ADMIN) {
      where.roles = { some: { role: { name: ROLES.ADMIN } } };
    } else if (filters.role === ROLES.USER) {
      where.roles = { some: { role: { name: ROLES.USER } } };
      where.NOT = { roles: { some: { role: { name: ROLES.ADMIN } } } };
    }
    if (filters.search) {
      where.OR = [
        { firstName: { contains: filters.search } },
        { lastName: { contains: filters.search } },
        { email: { contains: filters.search } },
        { phone: { contains: filters.search } },
      ];
    }

    const orderBy: Prisma.UserOrderByWithRelationInput[] =
      filters.sortBy === "name"
        ? [
            { firstName: filters.sortOrder },
            { lastName: filters.sortOrder },
            { createdAt: "desc" },
          ]
        : [{ createdAt: filters.sortOrder }, { id: "asc" }];

    const [data, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: adminSafeSelect,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { data, total };
  }

  createUser(data: CreateAdminUserRecord) {
    return this.prisma.$transaction((tx) =>
      tx.user.create({
        data: {
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          emailHash: data.emailHash,
          passwordHash: data.passwordHash,
          phone: null,
          phoneHash: "",
          roles: {
            create: {
              role: { connect: { name: data.role } },
            },
          },
        },
        select: adminSafeSelect,
      }),
    );
  }

  updateUser(id: string, data: UpdateAdminUserRecord) {
    return this.prisma.$transaction(async (tx) => {
      const { role, ...userData } = data;
      if (Object.keys(userData).length > 0) {
        await tx.user.update({
          where: { id },
          data: userData,
          select: { id: true },
        });
      }

      if (role !== undefined) {
        const roleRecord = await tx.role.findUniqueOrThrow({
          where: { name: role },
          select: { id: true },
        });
        await tx.userRole.deleteMany({ where: { userId: id } });
        await tx.userRole.create({
          data: { userId: id, roleId: roleRecord.id },
        });
      }

      return tx.user.findUniqueOrThrow({
        where: { id },
        select: adminSafeSelect,
      });
    });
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
      if (status !== UserStatus.ACTIVE) {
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

  deleteUser(id: string) {
    return this.updateStatus(id, UserStatus.DELETED);
  }

  countActiveAdmins() {
    return this.prisma.user.count({
      where: {
        status: UserStatus.ACTIVE,
        roles: { some: { role: { name: ROLES.ADMIN } } },
      },
    });
  }
}
