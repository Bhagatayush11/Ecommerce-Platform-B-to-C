import { Prisma, UserStatus } from "../../../generated/prisma";
import { hashIdentifier } from "../../common/utils/hash";
import {
  CreateAddressDTO,
  CreateUserDTO,
  UpdateAddressDTO,
  UserAuthIdentifier,
  UpdateUserDTO,
} from "./users.dto";
import { UserRepository } from "./users.repository";
import {
  notFoundError,
  unauthorized,
} from "../../common/errors/http-errors";

export class UserService {
  constructor(private readonly users: UserRepository) {}

  createUser(data: CreateUserDTO) {
    return this.users.create(data);
  }

  async getProfile(id: string) {
    const user = await this.users.findById(id);
    if (!user) {
      throw notFoundError("User not found");
    }
    return user;
  }

  async getCompleteProfile(id: string) {
    const user = await this.findCompleteById(id);
    if (!user) {
      throw notFoundError("User not found");
    }

    return {
      ...user,
      roles: user.roles.map((userRole) => ({
        userId: userRole.userId,
        roleId: userRole.roleId,
        assignedAt: userRole.assignedAt,
        role: {
          id: userRole.role.id,
          name: userRole.role.name,
          description: userRole.role.description,
          permissions: userRole.role.permissions.map(
            ({ permission }) => permission,
          ),
        },
      })),
    };
  }

  async getAuthorizationContext(id: string) {
    const user = await this.users.findAuthorizationById(id);
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw unauthorized("Authentication required");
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

  findById(id: string) {
    return this.users.findById(id);
  }

  findCompleteById(id: string) {
    return this.users.findCompleteById(id);
  }

  findByEmail(email: string) {
    return this.users.findByEmail(email);
  }

  findByPhone(phone: string) {
    return this.users.findByPhone(phone);
  }

  findForAuth(identifier: UserAuthIdentifier) {
    return this.users.findForAuth(identifier);
  }

  async updateProfile(id: string, data: UpdateUserDTO) {
    const user = await this.users.findById(id);
    if (!user) {
      throw notFoundError("User not found");
    }

    const updateData: Prisma.UserUpdateInput = {
      ...data,
    };
    if (data.phone !== undefined) {
      updateData.phoneHash = data.phone ? hashIdentifier(data.phone) : "";
    }
    return this.users.updateProfile(user.id, updateData);
  }

  async updateStatus(id: string, status: UserStatus) {
    const user = await this.users.findById(id);
    if (!user) {
      throw notFoundError("User not found");
    }

    return this.users.updateStatus(id, status);
  }

  async getAddresses(userId: string) {
    return this.users.findAddressesByUserId(userId);
  }

  async createAddress(userId: string, data: CreateAddressDTO) {
    return this.users.createAddress(userId, { ...data, userId });
  }

  async updateAddress(
    userId: string,
    addressId: string,
    data: UpdateAddressDTO,
  ) {
    const address = await this.users.findAddressById(addressId, userId);
    if (!address) {
      throw notFoundError("Address not found");
    }
    return this.users.updateAddress(addressId, userId, data);
  }

  async deleteAddress(userId: string, addressId: string) {
    const result = await this.users.deleteAddress(addressId, userId);
    if (result.count === 0) {
      throw notFoundError("Address not found");
    }
  }
}
