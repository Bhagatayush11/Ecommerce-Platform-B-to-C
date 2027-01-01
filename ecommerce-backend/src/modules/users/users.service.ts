import { Prisma, UserStatus } from "../../../generated/prisma";
import { env } from "../../config/env";
import { hashIdentifier } from "../../common/utils/hash";
import { normalizePhoneNumber } from "../../common/utils/phone";
import {
  CompleteUserDTO,
  UserResponseDTO,
  toAddressResponseDTO,
  toCompleteUserDTO,
  toUserResponseDTO,
} from "./users.dto";
import {
  CreateUserRecord,
  UserAuthIdentifier,
  UserRepository,
} from "./users.repository";
import {
  CreateAddressInput,
  UpdateAddressInput,
  UpdateProfileInput,
} from "./users.validation";
import {
  notFoundError,
  unauthorized,
} from "../../common/errors/http-errors";
import {
  AUTH_ERROR_MESSAGES,
  ADDRESS_ERROR_MESSAGES,
  USER_ERROR_MESSAGES,
} from "../../common/constants";
import { logger } from "../../config/logger";
import { CACHE_KEYS } from "../../common/constants/cache";
import { invalidateCacheKeys } from "../../common/utils/cache";

export class UserService {
  constructor(private readonly users: UserRepository) {}

  async createUser(data: CreateUserRecord): Promise<UserResponseDTO> {
    return toUserResponseDTO(await this.users.create(data));
  }

  async getProfile(id: string) {
    const user = await this.users.findById(id);
    if (!user) {
      throw notFoundError(USER_ERROR_MESSAGES.NOT_FOUND);
    }
    const profile = toUserResponseDTO(user);
    logger.info(
      { event: "users.profile.fetched", userId: user.id },
      "User profile fetched successfully",
    );
    return profile;
  }

  async getCompleteProfile(id: string): Promise<CompleteUserDTO> {
    const user = await this.users.findCompleteById(id);
    if (!user) {
      throw notFoundError(USER_ERROR_MESSAGES.NOT_FOUND);
    }

    const profile = toCompleteUserDTO(user);
    logger.info(
      { event: "users.profile.fetched", userId: user.id },
      "User profile fetched successfully",
    );
    return profile;
  }

  async getAuthorizationContext(id: string) {
    const user = await this.users.findAuthorizationById(id);
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw unauthorized(AUTH_ERROR_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    return {
      id: user.id,
      roles: user.roles.map(({ role }) => role.name),
      permissions: [
        ...new Set(
          user.roles.flatMap(({ role }) =>
            role.permissions.map(({ permission }) => permission.key),
          ),
        ),
      ],
    };
  }

  async getVerificationState(id: string) {
    const user = await this.users.findById(id);
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw unauthorized(AUTH_ERROR_MESSAGES.AUTHENTICATION_REQUIRED);
    }
    return {
      emailVerified: Boolean(user.emailVerified || user.emailVerifiedAt),
      phoneVerified: Boolean(user.phoneVerified || user.phoneVerifiedAt),
    };
  }

  async findById(id: string) {
    const user = await this.users.findById(id);
    return user ? toUserResponseDTO(user) : null;
  }

  async findByEmail(email: string) {
    const user = await this.users.findByEmail(email);
    return user ? toUserResponseDTO(user) : null;
  }

  async findByPhone(phone: string) {
    const user = await this.users.findByPhone(phone);
    return user ? toUserResponseDTO(user) : null;
  }

  findForAuth(identifier: UserAuthIdentifier) {
    return this.users.findForAuth(identifier);
  }

  async updateProfile(id: string, data: UpdateProfileInput) {
    const user = await this.users.findById(id);
    if (!user) {
      throw notFoundError(USER_ERROR_MESSAGES.NOT_FOUND);
    }

    const updateData: Prisma.UserUpdateInput = {
      ...data,
    };
    let phoneChanged = false;
    if (data.phone !== undefined) {
      const normalizedPhone = data.phone
        ? normalizePhoneNumber(data.phone, env.DEFAULT_PHONE_COUNTRY_CODE)
        : null;
      updateData.phone = normalizedPhone;
      updateData.phoneHash = normalizedPhone
        ? hashIdentifier(normalizedPhone)
        : "";
      if (normalizedPhone !== user.phone) {
        phoneChanged = true;
        updateData.phoneVerified = false;
        updateData.phoneVerifiedAt = null;
      }
    }
    const updatedUser = await this.users.updateProfile(user.id, updateData);
    await invalidateCacheKeys(CACHE_KEYS.users.profile(user.id));
    logger.info(
      {
        event: phoneChanged ? "users.phone.changed" : "users.profile.updated",
        userId: user.id,
        phoneChanged,
      },
      "User profile updated successfully",
    );
    return toUserResponseDTO(updatedUser);
  }

  async updateStatus(id: string, status: UserStatus) {
    const user = await this.users.findById(id);
    if (!user) {
      throw notFoundError(USER_ERROR_MESSAGES.NOT_FOUND);
    }

    const updatedUser = toUserResponseDTO(
      await this.users.updateStatus(id, status),
    );
    await invalidateCacheKeys(CACHE_KEYS.users.profile(id));
    logger.info(
      {
        event: "users.status.updated",
        userId: updatedUser.id,
        status: updatedUser.status,
      },
      "User account status updated successfully",
    );
    return updatedUser;
  }

  async getAddresses(userId: string) {
    const addresses = await this.users.findAddressesByUserId(userId);
    const result = addresses.map(toAddressResponseDTO);
    logger.info(
      {
        event: "users.addresses.fetched",
        userId,
        count: result.length,
      },
      "User addresses fetched successfully",
    );
    return result;
  }

  async getAddress(userId: string, addressId: string) {
    const address = await this.users.findAddressById(addressId, userId);
    if (!address) {
      throw notFoundError(ADDRESS_ERROR_MESSAGES.NOT_FOUND);
    }
    const result = toAddressResponseDTO(address);
    logger.info(
      {
        event: "users.address.fetched",
        userId,
        addressId: address.id,
      },
      "User address fetched successfully",
    );
    return result;
  }

  async createAddress(userId: string, data: CreateAddressInput) {
    const address = await this.users.createAddress(userId, data);
    await invalidateCacheKeys(CACHE_KEYS.users.profile(userId));
    logger.info(
      {
        event: "users.address.created",
        userId,
        addressId: address.id,
        isDefault: address.isDefault,
      },
      "User address added successfully",
    );
    return toAddressResponseDTO(address);
  }

  async updateAddress(
    userId: string,
    addressId: string,
    data: UpdateAddressInput,
  ) {
    const address = await this.users.findAddressById(addressId, userId);
    if (!address) {
      throw notFoundError(ADDRESS_ERROR_MESSAGES.NOT_FOUND);
    }
    const updatedAddress = await this.users.updateAddress(
      addressId,
      userId,
      data,
    );
    if (!updatedAddress) {
      throw notFoundError(ADDRESS_ERROR_MESSAGES.NOT_FOUND);
    }
    await invalidateCacheKeys(CACHE_KEYS.users.profile(userId));
    logger.info(
      {
        event: "users.address.updated",
        userId,
        addressId,
        defaultChanged: data.isDefault !== undefined,
      },
      "User address updated successfully",
    );
    return toAddressResponseDTO(updatedAddress);
  }

  async deleteAddress(userId: string, addressId: string) {
    const result = await this.users.deleteAddress(addressId, userId);
    if (result.count === 0) {
      throw notFoundError(ADDRESS_ERROR_MESSAGES.NOT_FOUND);
    }
    await invalidateCacheKeys(CACHE_KEYS.users.profile(userId));
    logger.info(
      { event: "users.address.deleted", userId, addressId },
      "User address deleted successfully",
    );
  }
}
