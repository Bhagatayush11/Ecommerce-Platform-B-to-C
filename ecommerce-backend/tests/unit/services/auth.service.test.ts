import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AuthTokenType,
  PrismaClient,
  UserStatus,
} from "../../../generated/prisma";
import {
  hashIdentifier,
  hashPassword,
  verifyPassword,
} from "../../../src/common/utils/hash";
import { ROLES } from "../../../src/common/constants";
import { logger } from "../../../src/config/logger";
import {
  createAccessToken,
  createRefreshToken,
  hashToken,
} from "../../../src/common/utils/token";
import { AuthRepository } from "../../../src/modules/auth/auth.repository";
import { AuthService } from "../../../src/modules/auth/auth.service";
import { AuthRequestMetadata } from "../../../src/modules/auth/auth.types";
import { RegisterInput } from "../../../src/modules/auth/auth.validation";
import { UserRepository } from "../../../src/modules/users/users.repository";
import { UserService } from "../../../src/modules/users/users.service";
import {
  createAuthUserFixture,
  createUserFixture,
} from "../../setup/factories";

vi.mock("../../../src/common/utils/hash", () => ({
  hashPassword: vi.fn(async () => "hashed-password"),
  verifyPassword: vi.fn(async () => true),
  hashIdentifier: vi.fn((value: string) => `hashed:${value}`),
}));

vi.mock("../../../src/common/utils/token", () => ({
  createAccessToken: vi.fn(() => ({
    token: "access-token",
    expiresIn: 900,
  })),
  createRefreshToken: vi.fn(() => "refresh-token"),
  hashToken: vi.fn((token: string) => `hashed-token:${token}`),
}));

const prisma = new PrismaClient({
  datasourceUrl: "mysql://test:test@127.0.0.1:3306/ecommerce_test",
});
const users = new UserService(new UserRepository(prisma));
const authRepository = new AuthRepository(prisma);
const service = new AuthService(users, authRepository);

const metadata: AuthRequestMetadata = {
  userAgent: "vitest",
  ipAddress: "127.0.0.1",
};

const registration: RegisterInput = {
  firstName: "Test",
  lastName: "Test",
  email: "user@example.test",
  phone: "+15551234567",
  password: "A-strong-test-password-2026",
};

function refreshRecord(overrides: {
  revokedAt?: Date | null;
  expiresAt?: Date;
  status?: UserStatus;
  roles?: string[];
} = {}) {
  return {
    id: "refresh-record-id",
    userId: "user-test-id",
    type: AuthTokenType.REFRESH_TOKEN,
    expiresAt: overrides.expiresAt ?? new Date(Date.now() + 60_000),
    revokedAt: overrides.revokedAt ?? null,
    user: {
      status: overrides.status ?? UserStatus.ACTIVE,
      roles: (overrides.roles ?? [ROLES.USER]).map((name) => ({
        role: { name },
      })),
    },
  };
}

describe("AuthService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("registers through UserService and persists only a hashed refresh token", async () => {
    const user = createUserFixture();
    vi.spyOn(users, "findByEmail").mockResolvedValue(null);
    vi.spyOn(users, "findByPhone").mockResolvedValue(null);
    const createUser = vi.spyOn(users, "createUser").mockResolvedValue(user);
    const createRefresh = vi
      .spyOn(authRepository, "createRefreshToken")
      .mockResolvedValue({
        id: "refresh-record-id",
        userId: user.id,
        expiresAt: new Date(Date.now() + 60_000),
      });

    const result = await service.register(registration, metadata);

    expect(hashPassword).toHaveBeenCalledWith(registration.password);
    expect(hashIdentifier).toHaveBeenCalledWith(registration.email);
    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: registration.email,
        phone: registration.phone,
        passwordHash: "hashed-password",
      }),
    );
    expect(createRefresh).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: user.id,
        tokenHash: "hashed-token:refresh-token",
        userAgent: metadata.userAgent,
        ipAddress: metadata.ipAddress,
      }),
    );
    expect(result).toMatchObject({
      user: { id: user.id, email: user.email },
      accessToken: "access-token",
      refreshToken: "refresh-token",
      tokenType: "Bearer",
      expiresIn: 900,
    });
    expect(result.user).not.toHaveProperty("passwordHash");
  });

  it("rejects registration when email or phone is already registered", async () => {
    vi.spyOn(users, "findByEmail").mockResolvedValue(
      createUserFixture(),
    );
    vi.spyOn(users, "findByPhone").mockResolvedValue(null);

    await expect(service.register(registration, metadata)).rejects.toMatchObject({
      statusCode: 409,
    });
  });

  it("authenticates with the supplied email or phone identifier", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    const authUser = createAuthUserFixture();
    vi.spyOn(users, "findForAuth").mockResolvedValue(authUser);
    vi.spyOn(authRepository, "createRefreshToken").mockResolvedValue({
      id: "refresh-record-id",
      userId: authUser.id,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const emailSession = await service.login(
      { email: authUser.email, password: "correct-password" },
      metadata,
    );
    const phoneSession = await service.login(
      { phone: authUser.phone ?? "", password: "correct-password" },
      metadata,
    );

    expect(users.findForAuth).toHaveBeenNthCalledWith(1, {
      email: authUser.email,
    });
    expect(users.findForAuth).toHaveBeenNthCalledWith(2, {
      phone: authUser.phone,
    });
    expect(verifyPassword).toHaveBeenCalledWith(
      "correct-password",
      authUser.passwordHash,
    );
    expect(emailSession.user.id).toBe(authUser.id);
    expect(phoneSession.user.id).toBe(authUser.id);
    expect(info).toHaveBeenNthCalledWith(
      1,
      {
        event: "auth.login.succeeded",
        userId: authUser.id,
        actorRole: ROLES.USER,
      },
      "User logged in",
    );
    expect(info).toHaveBeenNthCalledWith(
      2,
      {
        event: "auth.login.succeeded",
        userId: authUser.id,
        actorRole: ROLES.USER,
      },
      "User logged in",
    );
  });

  it("logs admins as admins, including accounts with both roles", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    const authUser = createAuthUserFixture({
      roles: [
        { role: { name: ROLES.USER } },
        { role: { name: ROLES.ADMIN } },
      ],
    });
    vi.spyOn(users, "findForAuth").mockResolvedValue(authUser);
    vi.spyOn(authRepository, "createRefreshToken").mockResolvedValue({
      id: "refresh-record-id",
      userId: authUser.id,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await service.login(
      { email: authUser.email, password: "correct-password" },
      metadata,
    );

    expect(info).toHaveBeenCalledExactlyOnceWith(
      {
        event: "auth.login.succeeded",
        userId: authUser.id,
        actorRole: ROLES.ADMIN,
      },
      "Admin logged in",
    );
  });

  it("rejects invalid passwords and inactive accounts", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const authUser = createAuthUserFixture();
    vi.spyOn(users, "findForAuth").mockResolvedValue(authUser);
    vi.mocked(verifyPassword).mockResolvedValue(false);

    await expect(
      service.login(
        { email: authUser.email, password: "wrong-password" },
        metadata,
      ),
    ).rejects.toMatchObject({ statusCode: 401 });
    expect(info).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      { event: "auth.login.failed" },
      "Login failed",
    );

    vi.mocked(verifyPassword).mockResolvedValue(true);
    vi.spyOn(users, "findForAuth").mockResolvedValue(
      createAuthUserFixture({ status: UserStatus.INACTIVE }),
    );

    await expect(
      service.login(
        { email: authUser.email, password: "correct-password" },
        metadata,
      ),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it("rotates a valid refresh token atomically", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    const user = createUserFixture();
    vi.spyOn(authRepository, "findRefreshToken").mockResolvedValue(
      refreshRecord(),
    );
    vi.spyOn(users, "findById").mockResolvedValue(user);
    const rotate = vi
      .spyOn(authRepository, "rotateRefreshToken")
      .mockResolvedValue(true);

    const result = await service.refresh("old-refresh-token", metadata);

    expect(hashToken).toHaveBeenCalledWith("old-refresh-token");
    expect(rotate).toHaveBeenCalledWith(
      "hashed-token:old-refresh-token",
      expect.objectContaining({
        userId: user.id,
        tokenHash: "hashed-token:refresh-token",
      }),
      expect.any(Date),
    );
    expect(result.refreshToken).toBe("refresh-token");
    expect(result.accessToken).toBe("access-token");
    expect(info).toHaveBeenCalledExactlyOnceWith(
      {
        event: "auth.token_refresh.succeeded",
        userId: user.id,
        actorRole: ROLES.USER,
      },
      "User session refreshed",
    );
  });

  it("revokes all sessions when a refresh token is reused", async () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    vi.spyOn(authRepository, "findRefreshToken").mockResolvedValue(
      refreshRecord({ revokedAt: new Date() }),
    );
    const revokeAll = vi
      .spyOn(authRepository, "revokeAllUserTokens")
      .mockResolvedValue({ count: 1 });

    await expect(
      service.refresh("reused-refresh-token", metadata),
    ).rejects.toMatchObject({ statusCode: 401 });
    expect(revokeAll).toHaveBeenCalledWith("user-test-id", expect.any(Date));
    expect(warn).toHaveBeenCalledWith(
      { event: "auth.token_refresh.failed", reason: "token_reuse" },
      "Token refresh failed",
    );
  });

  it("revokes a refresh token on logout", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    vi.spyOn(authRepository, "findRefreshToken").mockResolvedValue(
      refreshRecord(),
    );
    const revoke = vi
      .spyOn(authRepository, "revokeRefreshToken")
      .mockResolvedValue({ count: 1 });

    await expect(service.logout("refresh-token")).resolves.toBeUndefined();
    expect(revoke).toHaveBeenCalledWith(
      "hashed-token:refresh-token",
      expect.any(Date),
    );
    expect(info).toHaveBeenCalledExactlyOnceWith(
      {
        event: "auth.logout.succeeded",
        userId: "user-test-id",
        actorRole: ROLES.USER,
      },
      "User logged out",
    );
  });

  it("logs administrator logout with the administrator role", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    vi.spyOn(authRepository, "findRefreshToken").mockResolvedValue(
      refreshRecord({ roles: [ROLES.ADMIN] }),
    );
    vi.spyOn(authRepository, "revokeRefreshToken").mockResolvedValue({
      count: 1,
    });

    await service.logout("refresh-token");

    expect(info).toHaveBeenCalledExactlyOnceWith(
      {
        event: "auth.logout.succeeded",
        userId: "user-test-id",
        actorRole: ROLES.ADMIN,
      },
      "Admin logged out",
    );
  });
});