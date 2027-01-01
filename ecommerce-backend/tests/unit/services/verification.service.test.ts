import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserStatus, VerificationStatus } from "../../../generated/prisma";
import { VerificationService } from "../../../src/modules/auth/verification.service";
import type { VerificationRepository } from "../../../src/modules/auth/verification.repository";
import type { NotificationsService } from "../../../src/modules/notifications/notifications.service";
import { VERIFICATION_ERROR_MESSAGES } from "../../../src/common/constants";

const redisStore = new Map<string, string>();
const redisTtls = new Map<string, number>();
let redisReady = true;

vi.mock("../../../src/config/redis", () => ({
  isRedisReady: () => redisReady,
  redisGet: vi.fn(async (key: string) => redisStore.get(key) ?? null),
  redisSetEx: vi.fn(async (key: string, seconds: number, value: string) => {
    redisStore.set(key, value);
    redisTtls.set(key, seconds);
  }),
  redisSetNxEx: vi.fn(async (key: string, seconds: number, value: string) => {
    if (redisStore.has(key)) return false;
    redisStore.set(key, value);
    redisTtls.set(key, seconds);
    return true;
  }),
  redisDel: vi.fn(async (...keys: string[]) => {
    let count = 0;
    for (const key of keys) {
      if (redisStore.delete(key)) count++;
      redisTtls.delete(key);
    }
    return count;
  }),
  redisTtl: vi.fn(async (key: string) => redisTtls.get(key) ?? -2),
  redisIncr: vi.fn(async (key: string) => {
    const next = Number(redisStore.get(key) ?? "0") + 1;
    redisStore.set(key, String(next));
    return next;
  }),
  redisExpire: vi.fn(async (key: string, seconds: number) => {
    redisTtls.set(key, seconds);
    return true;
  }),
}));

vi.mock("../../../src/common/utils/cache", () => ({
  invalidateCacheKeys: vi.fn(async () => true),
}));

const metadata = { ipAddress: "127.0.0.1", userAgent: "vitest" };

function createUserFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: "user-1",
    firstName: "Aarav",
    lastName: "Sharma",
    email: "aarav@example.com",
    emailVerified: false,
    emailVerifiedAt: null,
    phone: "+919876543210",
    phoneVerified: false,
    phoneVerifiedAt: null,
    status: UserStatus.ACTIVE,
    avatarUrl: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("VerificationService", () => {
  let lastEmailOtp: string | null = null;
  let lastSmsOtp: string | null = null;
  let repo: Record<string, ReturnType<typeof vi.fn>>;
  let notifications: Record<string, ReturnType<typeof vi.fn>>;
  let service: VerificationService;

  beforeEach(() => {
    redisStore.clear();
    redisTtls.clear();
    redisReady = true;
    lastEmailOtp = null;
    lastSmsOtp = null;

    repo = {
      findUserById: vi.fn().mockResolvedValue(createUserFixture()),
      findUserByPhone: vi.fn().mockResolvedValue(null),
      supersedePendingRecords: vi.fn().mockResolvedValue({ count: 0 }),
      createRecord: vi.fn().mockImplementation(async (input) => ({
        id: "rec-1",
        ...input,
        status: VerificationStatus.PENDING,
        attempts: 0,
        createdAt: new Date(),
      })),
      updateRecordStatus: vi.fn().mockResolvedValue({}),
      incrementAttempts: vi.fn().mockResolvedValue({ id: "rec-1", attempts: 1, maxAttempts: 5 }),
      markEmailVerified: vi.fn().mockImplementation(async () =>
        createUserFixture({ emailVerified: true, emailVerifiedAt: new Date() }),
      ),
      markPhoneVerified: vi.fn().mockImplementation(async (_u, _r, phone) =>
        createUserFixture({
          phone,
          phoneVerified: true,
          phoneVerifiedAt: new Date(),
        }),
      ),
      createAuditLog: vi.fn().mockResolvedValue({ id: "audit-1" }),
    };

    notifications = {
      isEmailConfigured: vi.fn(() => true),
      isSmsConfigured: vi.fn(() => true),
      sendEmailVerificationOtp: vi.fn(async (input: { otp: string }) => {
        lastEmailOtp = input.otp;
      }),
      sendPhoneVerificationOtp: vi.fn(async (input: { otp: string }) => {
        lastSmsOtp = input.otp;
      }),
    };

    service = new VerificationService(
      repo as unknown as VerificationRepository,
      notifications as unknown as NotificationsService,
    );
  });

  it("sends email OTP, stores only hash, and verifies successfully without reuse", async () => {
    const sendResult = await service.sendEmailVerification("user-1", metadata);

    expect(sendResult.channel).toBe("EMAIL");
    expect(sendResult.maskedDestination).toBe("aa***@example.com");
    expect(lastEmailOtp).toMatch(/^\d{6}$/);
    expect(JSON.stringify(sendResult)).not.toContain(lastEmailOtp!);

    const storedRecordArg = repo.createRecord.mock.calls[0]?.[0] as {
      otpHash: string;
    };
    expect(storedRecordArg.otpHash).not.toBe(lastEmailOtp);

    const verifyResult = await service.verifyEmailOtp(
      "user-1",
      lastEmailOtp!,
      metadata,
    );
    expect(verifyResult.verified).toBe(true);
    expect(verifyResult.user.emailVerified).toBe(true);

    // Reuse must fail
    await expect(
      service.verifyEmailOtp("user-1", lastEmailOtp!, metadata),
    ).rejects.toThrow(VERIFICATION_ERROR_MESSAGES.INVALID_OR_EXPIRED_OTP);
  });

  it("enforces resend cooldown", async () => {
    await service.sendEmailVerification("user-1", metadata);
    await expect(
      service.sendEmailVerification("user-1", metadata),
    ).rejects.toThrow(VERIFICATION_ERROR_MESSAGES.RESEND_COOLDOWN);
  });

  it("rejects incorrect OTP and locks after max attempts", async () => {
    await service.sendEmailVerification("user-1", metadata);

    for (let i = 0; i < 4; i++) {
      await expect(
        service.verifyEmailOtp("user-1", "000000", metadata),
      ).rejects.toThrow(VERIFICATION_ERROR_MESSAGES.INVALID_OR_EXPIRED_OTP);
    }

    await expect(
      service.verifyEmailOtp("user-1", "000000", metadata),
    ).rejects.toThrow(VERIFICATION_ERROR_MESSAGES.MAX_ATTEMPTS_EXCEEDED);
  });

  it("fails closed with 503 when Redis is unavailable", async () => {
    redisReady = false;
    await expect(
      service.sendEmailVerification("user-1", metadata),
    ).rejects.toThrow(VERIFICATION_ERROR_MESSAGES.REDIS_UNAVAILABLE);
  });

  it("normalizes and verifies phone number independently", async () => {
    const sendResult = await service.sendPhoneVerification(
      "user-1",
      "98765 43210",
      metadata,
    );

    expect(sendResult.channel).toBe("PHONE");
    expect(lastSmsOtp).toMatch(/^\d{6}$/);

    const verifyResult = await service.verifyPhoneOtp(
      "user-1",
      lastSmsOtp!,
      metadata,
    );
    expect(verifyResult.verified).toBe(true);
    expect(verifyResult.user.phoneVerified).toBe(true);
    expect(repo.markPhoneVerified).toHaveBeenCalled();
  });

  it("rejects verifying a phone number already owned by another user", async () => {
    repo.findUserByPhone.mockResolvedValue({
      id: "other-user",
      phone: "+919876543210",
    });

    await expect(
      service.sendPhoneVerification("user-1", "+919876543210", metadata),
    ).rejects.toThrow(VERIFICATION_ERROR_MESSAGES.PHONE_ALREADY_IN_USE);
  });

  it("cleans up Redis OTP state when email provider fails", async () => {
    notifications.sendEmailVerificationOtp.mockRejectedValue(
      new Error("SMTP failure"),
    );

    await expect(
      service.sendEmailVerification("user-1", metadata),
    ).rejects.toThrow("SMTP failure");

    expect(redisStore.has("otp:v1:EMAIL:user-1")).toBe(false);
    expect(redisStore.has("otp:v1:cooldown:EMAIL:user-1")).toBe(false);
    expect(repo.updateRecordStatus).toHaveBeenCalledWith(
      "rec-1",
      VerificationStatus.FAILED,
    );
  });

  it("cleans up Redis OTP state when SMS provider fails", async () => {
    notifications.sendPhoneVerificationOtp.mockRejectedValue(
      new Error("SMS failure"),
    );

    await expect(
      service.sendPhoneVerification("user-1", "+919876543210", metadata),
    ).rejects.toThrow("SMS failure");

    expect(redisStore.has("otp:v1:PHONE:user-1")).toBe(false);
    expect(repo.updateRecordStatus).toHaveBeenCalledWith(
      "rec-1",
      VerificationStatus.FAILED,
    );
  });

  it("supersedes previous OTP when a new OTP is issued", async () => {
    await service.sendEmailVerification("user-1", metadata);
    const firstOtp = lastEmailOtp!;
    // Simulate cooldown expiry
    redisStore.delete("otp:v1:cooldown:EMAIL:user-1");
    redisTtls.delete("otp:v1:cooldown:EMAIL:user-1");

    await service.sendEmailVerification("user-1", metadata);
    expect(repo.supersedePendingRecords).toHaveBeenCalledTimes(2);

    if (firstOtp !== lastEmailOtp) {
      await expect(
        service.verifyEmailOtp("user-1", firstOtp, metadata),
      ).rejects.toThrow(VERIFICATION_ERROR_MESSAGES.INVALID_OR_EXPIRED_OTP);
    }
  });
});
