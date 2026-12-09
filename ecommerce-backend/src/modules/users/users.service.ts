import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { Prisma } from "../../../generated/prisma";
import {
  CreateAddressDTO,
  CreateUserDTO,
  LoginUserDTO,
  UpdateAddressDTO,
  UpdateUserDTO,
  UserResponseDTO,
} from "./users.dto";
import { UserRepository } from "./users.repository";
import {
  conflict,
  notFoundError,
  unauthorized,
} from "../../common/errors/http-errors";

export class UserService {
  constructor(private readonly users: UserRepository) {}

  async createUser(data: CreateUserDTO): Promise<UserResponseDTO> {
    const existing = await this.users.findByEmail(data.email);
    if (existing) {
      throw conflict("Email is already registered");
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    
    const createData: Prisma.UserCreateInput = {
      firstName: data.firstName,
      lastName: data.lastName ?? null,
      email: data.email,
      phone: data.phone ?? null,
      passwordHash,
      emailHash: createHash("sha256").update(data.email).digest("hex"),
      phoneHash: data.phone
        ? createHash("sha256").update(data.phone).digest("hex")
        : "",
    };

    return this.users.create(createData);
  }

  async login(data: LoginUserDTO) {
    const user = await this.users.findForAuth({
      email: data.email,
      phone: data.phone,
    });

    if (!user || !(await bcrypt.compare(data.password, user.passwordHash))) {
      throw unauthorized("Invalid email or password");
    }

    const {
      passwordHash: _passwordHash,
      emailHash: _emailHash,
      phoneHash: _phoneHash,
      ...safeUser
    } = user;
    return safeUser;
  }

  async getProfile(id: string) {
    const user = await this.users.findById(id);
    if (!user) {
      throw notFoundError("User not found");
    }
    return user;
  }

  async getCompleteProfile(id: string) {
    const user = await this.users.findCompleteById(id);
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

  async updateProfile(email: string, data: UpdateUserDTO) {
    const user = await this.users.findByEmail(email);
    if (!user) {
      throw notFoundError("User not found");
    }

    const updateData: Prisma.UserUpdateInput = {
      ...data,
    };
    return this.users.updateProfile(user.id, updateData);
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
