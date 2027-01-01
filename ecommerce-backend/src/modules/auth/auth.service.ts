import {
  AuthTokenType,
  Prisma,
  UserStatus,
} from "../../../generated/prisma";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import {
  conflict,
  unauthorized,
} from "../../common/errors/http-errors";
import { AUTH_ERROR_MESSAGES, ROLES } from "../../common/constants";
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
import { normalizePhoneNumber } from "../../common/utils/phone";
import { UserService } from "../users/users.service";
import { UserResponseDTO } from "../users/users.dto";
import { UserAuthIdentifier } from "../users/users.repository";
import { AuthRepository, NewRefreshToken } from "./auth.repository";
import { AuthSessionDTO, toAuthSessionDTO } from "./auth.dto";
import { AuthRequestMetadata } from "./auth.types";
import { LoginInput, RegisterInput } from "./auth.validation";
import type { VerificationService } from "./verification.service";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

function getActorLogIdentity(roleNames: readonly string[]) {
  if (roleNames.includes(ROLES.ADMIN)) {
    return { role: ROLES.ADMIN, label: "Admin" };
  }
  return { role: ROLES.USER, label: "User" };
}

export class AuthService {
  constructor(
    private readonly users: UserService,
    private readonly authRepository: AuthRepository,
    private readonly verification?: VerificationService,
  ) {}

  async register(
    input: RegisterInput,
    metadata: AuthRequestMetadata,
  ): Promise<AuthSessionDTO> {
    const normalizedPhone = input.phone
      ? normalizePhoneNumber(input.phone, env.DEFAULT_PHONE_COUNTRY_CODE)
      : null;

    const [existingEmail, existingPhone] = await Promise.all([
      this.users.findByEmail(input.email),
      normalizedPhone ? this.users.findByPhone(normalizedPhone) : null,
    ]);

    if (existingEmail || existingPhone) {
      logger.warn(
        { event: "auth.registration.rejected", reason: "duplicate_account" },
        "Registration rejected",
      );
      throw conflict(AUTH_ERROR_MESSAGES.EMAIL_OR_PHONE_ALREADY_REGISTERED);
    }

    const data = {
      firstName: input.firstName,
      lastName: input.lastName ?? null,
      email: input.email,
      phone: normalizedPhone,
      passwordHash: await hashPassword(input.password),
      emailHash: hashIdentifier(input.email),
      phoneHash: normalizedPhone ? hashIdentifier(normalizedPhone) : "",
    };

    let user: UserResponseDTO;
    try {
      user = await this.users.createUser(data);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        logger.warn(
          { event: "auth.registration.rejected", reason: "duplicate_account" },
          "Registration rejected",
        );
        throw conflict(AUTH_ERROR_MESSAGES.EMAIL_OR_PHONE_ALREADY_REGISTERED);
      }
      throw error;
    }

    if (this.verification) {
      await this.verification.sendRegistrationEmailOtpBestEffort(
        user.id,
        metadata,
      );
    }

    const session = await this.createSession(user, metadata);
    logger.info(
      { event: "auth.registration.succeeded", userId: user.id },
      "User registered",
    );
    return session;
  }

  async login(
    input: LoginInput,
    metadata: AuthRequestMetadata,
  ): Promise<AuthSessionDTO> {
    const identifier: UserAuthIdentifier = input.email
      ? { email: input.email }
      : {
          phone: normalizePhoneNumber(
            input.phone ?? "",
            env.DEFAULT_PHONE_COUNTRY_CODE,
          ),
        };
    const user = await this.users.findForAuth(identifier);

    if (
      !user ||
      user.status !== UserStatus.ACTIVE ||
      !(await verifyPassword(input.password, user.passwordHash))
    ) {
      logger.warn({ event: "auth.login.failed" }, "Login failed");
      throw unauthorized(AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS);
    }

    const { passwordHash: _passwordHash, ...safeUser } = user;
    const session = await this.createSession(safeUser, metadata);
    const actor = getActorLogIdentity(
      user.roles.map(({ role }) => role.name),
    );
    logger.info(
      {
        event: "auth.login.succeeded",
        userId: safeUser.id,
        actorRole: actor.role,
      },
      `${actor.label} logged in`,
    );
    return session;
  }

  async refresh(
    refreshToken: string,
    metadata: AuthRequestMetadata,
  ): Promise<AuthSessionDTO> {
    const now = new Date();
    const currentTokenHash = hashToken(refreshToken);
    const current = await this.authRepository.findRefreshToken(currentTokenHash);

    if (!current || current.type !== AuthTokenType.REFRESH_TOKEN) {
      logger.warn(
        { event: "auth.token_refresh.failed", reason: "invalid_token" },
        "Token refresh failed",
      );
      throw unauthorized(AUTH_ERROR_MESSAGES.INVALID_REFRESH_TOKEN);
    }

    if (current.revokedAt) {
      await this.authRepository.revokeAllUserTokens(current.userId, now);
      logger.warn(
        { event: "auth.token_refresh.failed", reason: "token_reuse" },
        "Token refresh failed",
      );
      throw unauthorized(AUTH_ERROR_MESSAGES.REFRESH_TOKEN_REUSE_DETECTED);
    }

    if (current.expiresAt <= now) {
      await this.authRepository.revokeRefreshToken(currentTokenHash, now);
      logger.warn(
        { event: "auth.token_refresh.failed", reason: "expired_token" },
        "Token refresh failed",
      );
      throw unauthorized(AUTH_ERROR_MESSAGES.INVALID_REFRESH_TOKEN);
    }

    if (current.user.status !== UserStatus.ACTIVE) {
      await this.authRepository.revokeAllUserTokens(current.userId, now);
      logger.warn(
        { event: "auth.token_refresh.failed", reason: "inactive_account" },
        "Token refresh failed",
      );
      throw unauthorized(AUTH_ERROR_MESSAGES.ACCOUNT_INACTIVE);
    }

    const user = await this.users.findById(current.userId);
    if (!user || user.status !== UserStatus.ACTIVE) {
      await this.authRepository.revokeAllUserTokens(current.userId, now);
      logger.warn(
        { event: "auth.token_refresh.failed", reason: "inactive_account" },
        "Token refresh failed",
      );
      throw unauthorized(AUTH_ERROR_MESSAGES.ACCOUNT_INACTIVE);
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
      logger.warn(
        { event: "auth.token_refresh.failed", reason: "token_reuse" },
        "Token refresh failed",
      );
      throw unauthorized(AUTH_ERROR_MESSAGES.REFRESH_TOKEN_REUSE_DETECTED);
    }

    const actor = getActorLogIdentity(
      current.user.roles.map(({ role }) => role.name),
    );
    logger.info(
      {
        event: "auth.token_refresh.succeeded",
        userId: user.id,
        actorRole: actor.role,
      },
      `${actor.label} session refreshed`,
    );
    return this.sessionResponse(user, accessToken, replacementToken);
  }

  async logout(refreshToken: string): Promise<void> {
    const tokenHash = hashToken(refreshToken);
    const token = await this.authRepository.findRefreshToken(tokenHash);
    if (!token || token.type !== AuthTokenType.REFRESH_TOKEN) {
      logger.warn(
        { event: "auth.logout.failed", reason: "invalid_token" },
        "Logout failed",
      );
      throw unauthorized(AUTH_ERROR_MESSAGES.INVALID_REFRESH_TOKEN);
    }

    await this.authRepository.revokeRefreshToken(tokenHash, new Date());
    const actor = getActorLogIdentity(
      token.user.roles.map(({ role }) => role.name),
    );
    logger.info(
      {
        event: "auth.logout.succeeded",
        userId: token.userId,
        actorRole: actor.role,
      },
      `${actor.label} logged out`,
    );
  }

  private async createSession(
    user: UserResponseDTO,
    metadata: AuthRequestMetadata,
  ): Promise<AuthSessionDTO> {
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
            env.REFRESH_TOKEN_TTL_DAYS * DAY_IN_MS,
        ),
      userAgent: metadata.userAgent,
      ipAddress: metadata.ipAddress,
    };
  }

  private sessionResponse(
    user: UserResponseDTO,
    accessToken: ReturnType<typeof createAccessToken>,
    refreshToken: string,
  ): AuthSessionDTO {
    return toAuthSessionDTO(
      user,
      accessToken.token,
      refreshToken,
      accessToken.expiresIn,
    );
  }

}
