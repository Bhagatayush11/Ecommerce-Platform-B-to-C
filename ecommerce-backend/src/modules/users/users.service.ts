import { Prisma, UserStatus } from "../../../generated/prisma";
import { hashIdentifier } from "../../common/utils/hash";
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
    return toUserResponseDTO(user);
  }

  async getCompleteProfile(id: string): Promise<CompleteUserDTO> {
    const user = await this.users.findCompleteById(id);
    if (!user) {
      throw notFoundError(USER_ERROR_MESSAGES.NOT_FOUND);
    }

    return toCompleteUserDTO(user);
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
    if (data.phone !== undefined) {
      updateData.phoneHash = data.phone ? hashIdentifier(data.phone) : "";
    }
    return toUserResponseDTO(await this.users.updateProfile(user.id, updateData));
  }

  async updateStatus(id: string, status: UserStatus) {
    const user = await this.users.findById(id);
    if (!user) {
      throw notFoundError(USER_ERROR_MESSAGES.NOT_FOUND);
    }

    return toUserResponseDTO(await this.users.updateStatus(id, status));
  }

  async getAddresses(userId: string) {
    const addresses = await this.users.findAddressesByUserId(userId);
    return addresses.map(toAddressResponseDTO);
  }

  async getAddress(userId: string, addressId: string) {
    const address = await this.users.findAddressById(addressId, userId);
    if (!address) {
      throw notFoundError(ADDRESS_ERROR_MESSAGES.NOT_FOUND);
    }
    return toAddressResponseDTO(address);
  }

  async createAddress(userId: string, data: CreateAddressInput) {
    return toAddressResponseDTO(await this.users.createAddress(userId, data));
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
    return toAddressResponseDTO(updatedAddress);
  }

  async deleteAddress(userId: string, addressId: string) {
    const result = await this.users.deleteAddress(addressId, userId);
    if (result.count === 0) {
      throw notFoundError(ADDRESS_ERROR_MESSAGES.NOT_FOUND);
    }
  }
}
