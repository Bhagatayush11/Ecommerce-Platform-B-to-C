import { Prisma, UserStatus } from "../../../generated/prisma";
import {
  ADMIN_ERROR_MESSAGES,
  CACHE_KEYS,
  ROLES,
  USER_ERROR_MESSAGES,
} from "../../common/constants";
import {
  conflict,
  forbidden,
  notFoundError,
} from "../../common/errors/http-errors";
import { invalidateCacheKeys } from "../../common/utils/cache";
import { hashIdentifier, hashPassword } from "../../common/utils/hash";
import { logger } from "../../config/logger";
import {
  AdminUserDTO,
  AdminUserDetailsDTO,
  AdminUserListDTO,
  toAdminUserDTO,
  toAdminUserDetailsDTO,
} from "./admin.dto";
import {
  AdminRepository,
  CreateAdminUserRecord,
  UpdateAdminUserRecord,
} from "./admin.repository";
import {
  CreateUserInput,
  ListUsersInput,
  UpdateAdminProfileInput,
  UpdateStatusInput,
  UpdateUserInput,
} from "./admin.validation";

export class AdminService {
  constructor(private readonly admins: AdminRepository) {}

  async getProfile(id: string): Promise<AdminUserDTO> {
    const admin = await this.admins.findAdminById(id);
    if (!admin) {
      throw notFoundError(ADMIN_ERROR_MESSAGES.RESOURCE_NOT_FOUND);
    }

    logger.info(
      { event: "admin.profile.fetched", adminId: id },
      "Admin profile fetched successfully",
    );
    return toAdminUserDTO(admin);
  }

  async updateProfile(
    id: string,
    data: UpdateAdminProfileInput,
  ): Promise<AdminUserDTO> {
    const existing = await this.admins.findAdminById(id);
    if (!existing) {
      throw notFoundError(ADMIN_ERROR_MESSAGES.RESOURCE_NOT_FOUND);
    }

    const updated = await this.updateAdminProfileRecord(id, data);
    await invalidateCacheKeys(CACHE_KEYS.users.profile(id));
    logger.info(
      { event: "admin.profile.updated", adminId: id },
      "Admin profile updated successfully",
    );
    return toAdminUserDTO(updated);
  }

  async listUsers(filters: ListUsersInput): Promise<AdminUserListDTO> {
    const result = await this.admins.findUsers(filters);
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;

    logger.info(
      { event: "admin.users.list.fetched", count: result.data.length },
      "Administrative user list fetched successfully",
    );
    return {
      data: result.data.map(toAdminUserDTO),
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };
  }

  async getUserById(id: string): Promise<AdminUserDetailsDTO> {
    const user = await this.admins.findUserDetailsById(id);
    if (!user || user.status === UserStatus.DELETED) {
      throw notFoundError(USER_ERROR_MESSAGES.NOT_FOUND);
    }
    return toAdminUserDetailsDTO(user);
  }

  async createUser(
    input: CreateUserInput,
    actorId: string,
  ): Promise<AdminUserDTO> {
    const record: CreateAdminUserRecord = {
      firstName: input.firstName,
      lastName: input.lastName ?? null,
      email: input.email,
      emailHash: hashIdentifier(input.email),
      passwordHash: await hashPassword(input.password),
      role: input.role,
    };

    try {
      const created = await this.admins.createUser(record);
      logger.info(
        { event: "admin.user.created", actorId, role: input.role },
        "User account created by an administrator",
      );
      return toAdminUserDTO(created);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw conflict(ADMIN_ERROR_MESSAGES.ACCOUNT_ALREADY_EXISTS);
      }
      throw error;
    }
  }

  async updateUser(
    id: string,
    input: UpdateUserInput,
    actorId: string,
  ): Promise<AdminUserDTO> {
    const target = await this.admins.findUserById(id);
    if (!target || target.status === UserStatus.DELETED) {
      throw notFoundError(USER_ERROR_MESSAGES.NOT_FOUND);
    }
    if (id === actorId && input.role !== undefined) {
      throw forbidden(ADMIN_ERROR_MESSAGES.OPERATION_NOT_ALLOWED);
    }
    if (
      input.role === ROLES.USER &&
      target.status === UserStatus.ACTIVE &&
      target.roles.some(({ role }) => role.name === ROLES.ADMIN)
    ) {
      await this.ensureAnotherActiveAdmin(target.id);
    }

    const updateData: UpdateAdminUserRecord = { ...input };
    if (input.email !== undefined) {
      updateData.emailHash = hashIdentifier(input.email);
    }

    try {
      const updated = await this.admins.updateUser(id, updateData);
      await invalidateCacheKeys(CACHE_KEYS.users.profile(id));
      logger.info(
        { event: "admin.user.updated", actorId, targetId: id },
        "User account updated by an administrator",
      );
      return toAdminUserDTO(updated);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw conflict(ADMIN_ERROR_MESSAGES.ACCOUNT_ALREADY_EXISTS);
      }
      throw error;
    }
  }

  async updateUserStatus(
    id: string,
    input: UpdateStatusInput,
    actorId: string,
  ): Promise<AdminUserDTO> {
    const target = await this.admins.findUserById(id);
    if (!target || target.status === UserStatus.DELETED) {
      throw notFoundError(USER_ERROR_MESSAGES.NOT_FOUND);
    }
    if (id === actorId) {
      throw forbidden(ADMIN_ERROR_MESSAGES.OPERATION_NOT_ALLOWED);
    }
    if (
      input.status !== UserStatus.ACTIVE &&
      target.status === UserStatus.ACTIVE &&
      target.roles.some(({ role }) => role.name === ROLES.ADMIN)
    ) {
      await this.ensureAnotherActiveAdmin(target.id);
    }

    const updated = await this.admins.updateStatus(id, input.status);
    await invalidateCacheKeys(CACHE_KEYS.users.profile(id));
    logger.info(
      {
        event: "admin.user.status.updated",
        actorId,
        targetId: id,
        status: input.status,
      },
      "User account status updated successfully",
    );
    return toAdminUserDTO(updated);
  }

  async deleteUser(id: string, actorId: string): Promise<AdminUserDTO> {
    const target = await this.admins.findUserById(id);
    if (!target || target.status === UserStatus.DELETED) {
      throw notFoundError(USER_ERROR_MESSAGES.NOT_FOUND);
    }
    if (id === actorId) {
      throw forbidden(ADMIN_ERROR_MESSAGES.OPERATION_NOT_ALLOWED);
    }
    if (
      target.status === UserStatus.ACTIVE &&
      target.roles.some(({ role }) => role.name === ROLES.ADMIN)
    ) {
      await this.ensureAnotherActiveAdmin(target.id);
    }

    const deleted = toAdminUserDTO(await this.admins.deleteUser(id));
    await invalidateCacheKeys(CACHE_KEYS.users.profile(id));
    logger.info(
      { event: "admin.user.deleted", actorId, targetId: id },
      "User account marked as deleted by an administrator",
    );
    return deleted;
  }

  private async ensureAnotherActiveAdmin(targetId: string) {
    if ((await this.admins.countActiveAdmins()) <= 1) {
      logger.warn(
        {
          event: "admin.user.operation.rejected",
          targetId,
          reason: "last_admin",
        },
        "The last active admin account cannot be removed",
      );
      throw forbidden(ADMIN_ERROR_MESSAGES.OPERATION_NOT_ALLOWED);
    }
  }

  private async updateAdminProfileRecord(
    id: string,
    data: UpdateAdminProfileInput,
  ) {
    try {
      return await this.admins.update(id, data);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw conflict(ADMIN_ERROR_MESSAGES.ACCOUNT_ALREADY_EXISTS);
      }
      throw error;
    }
  }
}
