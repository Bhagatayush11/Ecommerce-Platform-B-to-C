import { Prisma, UserStatus } from "../../../generated/prisma";
import {
  ADMIN_ERROR_MESSAGES,
  CACHE_KEYS,
  USER_ERROR_MESSAGES,
} from "../../common/constants";
import { conflict, notFoundError } from "../../common/errors/http-errors";
import { invalidateCacheKeys } from "../../common/utils/cache";
import { logger } from "../../config/logger";
import {
  AdminUserListDTO,
  AdminUserDTO,
  toAdminUserDTO,
} from "./admin.dto";
import { AdminRepository } from "./admin.repository";
import {
  ListUsersInput,
  UpdateAdminProfileInput,
  UpdateStatusInput,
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

  async getUserById(id: string): Promise<AdminUserDTO> {
    const user = await this.admins.findUserById(id);
    if (!user) {
      throw notFoundError(USER_ERROR_MESSAGES.NOT_FOUND);
    }
    return toAdminUserDTO(user);
  }

  async updateUserStatus(
    id: string,
    input: UpdateStatusInput,
    actorId: string,
  ): Promise<AdminUserDTO> {
    const target = await this.admins.findUserById(id);
    if (!target) {
      throw notFoundError(USER_ERROR_MESSAGES.NOT_FOUND);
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
