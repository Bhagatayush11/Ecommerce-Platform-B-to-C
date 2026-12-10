import {
  AuthTokenType,
  Prisma,
  UserStatus,
} from "../../../generated/prisma";
import { authEnvironment } from "../../config/env";
import {
  badRequest,
  conflict,
  unauthorized,
} from "../../common/errors/http-errors";
import {
  createAccessToken,
  createRefreshToken,
  hashToken,
} from "../../common/utils/token";
import {
  hashIdentifier,
  hashPassword,
  verifyPassword,
} from "../../common/utils/hash";
import { UserService } from "../users/users.service";
import {
  UserAuthIdentifier,
  UserResponseDTO,
} from "../users/users.dto";
import { AuthRepository, NewRefreshToken } from "./auth.repository";
import {
  AuthRequestMetadata,
  AuthSession,
  LoginInput,
  RegisterInput,
} from "./auth.types";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

export class AuthService {
  constructor(
    private readonly users: UserService,
    private readonly authRepository: AuthRepository,
  ) {}

  async register(
    input: RegisterInput,
    metadata: AuthRequestMetadata,
  ): Promise<AuthSession> {
    const [existingEmail, existingPhone] = await Promise.all([
      this.users.findByEmail(input.email),
      input.phone ? this.users.findByPhone(input.phone) : null,
    ]);

    if (existingEmail || existingPhone) {
      throw conflict("Email or phone is already registered");
    }

    const data = {
      firstName: input.firstName,
      lastName: input.lastName ?? null,
      email: input.email,
      phone: input.phone ?? null,
      passwordHash: await hashPassword(input.password),
      emailHash: hashIdentifier(input.email),
      phoneHash: input.phone ? hashIdentifier(input.phone) : "",
    };

    let user: UserResponseDTO;
    try {
      user = await this.users.createUser(data);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw conflict("Email or phone is already registered");
      }
      throw error;
    }

    return this.createSession(user, metadata);
  }

  async login(
    input: LoginInput,
    metadata: AuthRequestMetadata,
  ): Promise<AuthSession> {
    if (Boolean(input.email) === Boolean(input.phone)) {
      throw badRequest("Provide either email or phone, not both");
    }

    const identifier: UserAuthIdentifier = input.email
      ? { email: input.email }
      : { phone: input.phone ?? "" };
    const user = await this.users.findForAuth(identifier);

    if (
      !user ||
      user.status !== UserStatus.ACTIVE ||
      !(await verifyPassword(input.password, user.passwordHash))
    ) {
      throw unauthorized("Invalid login credentials");
    }

    const { passwordHash: _passwordHash, ...safeUser } = user;
    return this.createSession(safeUser, metadata);
  }

  async refresh(
    refreshToken: string,
    metadata: AuthRequestMetadata,
  ): Promise<AuthSession> {
    const now = new Date();
    const currentTokenHash = hashToken(refreshToken);
    const current = await this.authRepository.findRefreshToken(currentTokenHash);

    if (!current || current.type !== AuthTokenType.REFRESH_TOKEN) {
      throw unauthorized("Invalid or expired refresh token");
    }

    if (current.revokedAt) {
      await this.authRepository.revokeAllUserTokens(current.userId, now);
      throw unauthorized("Refresh token reuse detected");
    }

    if (current.expiresAt <= now) {
      await this.authRepository.revokeRefreshToken(currentTokenHash, now);
      throw unauthorized("Invalid or expired refresh token");
    }

    if (current.user.status !== UserStatus.ACTIVE) {
      await this.authRepository.revokeAllUserTokens(current.userId, now);
      throw unauthorized("Account is not active");
    }

    const user = await this.users.findById(current.userId);
    if (!user || user.status !== UserStatus.ACTIVE) {
      await this.authRepository.revokeAllUserTokens(current.userId, now);
      throw unauthorized("Account is not active");
    }

    const replacementToken = createRefreshToken();
    const replacement = this.createRefreshTokenRecord(
      user.id,
      replacementToken,
      metadata,
      now,
    );
    const accessToken = createAccessToken(user.id);
    const rotated = await this.authRepository.rotateRefreshToken(
      currentTokenHash,
      replacement,
      now,
    );

    if (!rotated) {
      await this.authRepository.revokeAllUserTokens(user.id, now);
      throw unauthorized("Refresh token reuse detected");
    }

    return this.sessionResponse(user, accessToken, replacementToken);
  }

  async logout(refreshToken: string): Promise<void> {
    const tokenHash = hashToken(refreshToken);
    const token = await this.authRepository.findRefreshToken(tokenHash);
    if (!token || token.type !== AuthTokenType.REFRESH_TOKEN) {
      throw unauthorized("Invalid refresh token");
    }

    await this.authRepository.revokeRefreshToken(tokenHash, new Date());
  }

  private async createSession(
    user: AuthSession["user"],
    metadata: AuthRequestMetadata,
  ): Promise<AuthSession> {
    const refreshToken = createRefreshToken();
    const accessToken = createAccessToken(user.id);
    await this.authRepository.createRefreshToken(
      this.createRefreshTokenRecord(
        user.id,
        refreshToken,
        metadata,
        new Date(),
      ),
    );

    return this.sessionResponse(user, accessToken, refreshToken);
  }

  private createRefreshTokenRecord(
    userId: string,
    refreshToken: string,
    metadata: AuthRequestMetadata,
    now: Date,
  ): NewRefreshToken {
    return {
      userId,
      tokenHash: hashToken(refreshToken),
      expiresAt:
        new Date(
          now.getTime() +
            authEnvironment.REFRESH_TOKEN_TTL_DAYS * DAY_IN_MS,
        ),
      userAgent: metadata.userAgent,
      ipAddress: metadata.ipAddress,
    };
  }

  private sessionResponse(
    user: AuthSession["user"],
    accessToken: ReturnType<typeof createAccessToken>,
    refreshToken: string,
  ): AuthSession {
    return {
      user,
      accessToken: accessToken.token,
      refreshToken,
      tokenType: "Bearer",
      expiresIn: accessToken.expiresIn,
    };
  }

}
