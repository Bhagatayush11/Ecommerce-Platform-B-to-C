import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { Prisma } from "../../../generated/prisma";
import {
  badRequest,
  conflict,
  unauthorized,
} from "../../common/errors/http-errors";
import { AuthRepository } from "./auth.repository";
import { LoginInput, RegisterInput } from "./auth.types";

export class AuthService {
  constructor(private readonly authRepository: AuthRepository) {}

  register(input: RegisterInput) {
    return this.createUser(input);
  }

  private async createUser(input: RegisterInput) {
    const existing = await this.authRepository.findExistingUser(
      input.email,
      input.phone,
    );
    if (existing) {
      throw conflict("Email or phone is already registered");
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const data: Prisma.UserCreateInput = {
      firstName: input.firstName,
      lastName: input.lastName ?? null,
      email: input.email,
      phone: input.phone ?? null,
      passwordHash,
      emailHash: createHash("sha256").update(input.email).digest("hex"),
      phoneHash: input.phone
        ? createHash("sha256").update(input.phone).digest("hex")
        : "",
    };

    return this.authRepository.createUser(data);
  }

  async login(input: LoginInput) {
    if (Boolean(input.email) === Boolean(input.phone)) {
      throw badRequest("Provide either email or phone, not both");
    }

    const user = input.email
      ? await this.authRepository.findActiveUserByEmail(input.email)
      : input.phone
        ? await this.authRepository.findActiveUserByPhone(input.phone)
        : null;

    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw unauthorized("Invalid login credentials");
    }

    const {
      passwordHash: _passwordHash,
      emailHash: _emailHash,
      phoneHash: _phoneHash,
      ...safeUser
    } = user;

    return safeUser;
  }
}