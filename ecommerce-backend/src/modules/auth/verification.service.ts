import {
  Prisma,
  UserStatus,
  VerificationChannel,
  VerificationStatus,
} from "../../../generated/prisma";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import {
  isRedisReady,
  redisDel,
  redisExpire,
  redisGet,
  redisIncr,
  redisSetEx,
  redisSetNxEx,
  redisTtl,
} from "../../config/redis";
import {
  CACHE_KEYS,
  VERIFICATION_AUDIT_ACTIONS,
  VERIFICATION_ERROR_MESSAGES,
  VERIFICATION_SUCCESS_MESSAGES,
} from "../../common/constants";
import {
  badRequest,
  conflict,
  notFoundError,
  serviceUnavailable,
  tooManyRequests,
} from "../../common/errors/http-errors";
import { hashIdentifier } from "../../common/utils/hash";
import {
  generateOtp,
  hashOtp,
  maskDestination,
  verifyOtpHash,
} from "../../common/utils/otp";
import { normalizePhoneNumber } from "../../common/utils/phone";
import { invalidateCacheKeys } from "../../common/utils/cache";
import { NotificationsService } from "../notifications/notifications.service";
import { toUserResponseDTO, type UserResponseDTO } from "../users/users.dto";
import type { AuthRequestMetadata } from "./auth.types";
import { VerificationRepository } from "./verification.repository";

interface RedisOtpPayload {
  recordId: string;
  destination: string;
  otpHash: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: string;
}

export interface SendVerificationResult {
  channel: VerificationChannel;
  maskedDestination: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
  message: string;
}

export interface VerifyOtpResult {
  channel: VerificationChannel;
  verified: true;
  verifiedAt: Date;
  message: string;
  user: UserResponseDTO;
}

const LOCK_TTL_SECONDS = 15;

export class VerificationService {
  constructor(
    private readonly repository: VerificationRepository,
    private readonly notifications: NotificationsService = new NotificationsService(),
  ) {}

  private assertRedisReady(): void {
    if (!isRedisReady()) {
      logger.error(
        { event: "verification.redis.unavailable" },
        "Verification blocked because Redis is unavailable",
      );
      throw serviceUnavailable(VERIFICATION_ERROR_MESSAGES.REDIS_UNAVAILABLE);
    }
  }

  private async safeAudit(
    userId: string | null,
    action: string,
    channel: VerificationChannel,
    outcome: "SUCCESS" | "FAILURE" | "REQUESTED",
    metadata: AuthRequestMetadata,
    extra: Record<string, string | number | boolean | null> = {},
  ): Promise<void> {
    try {
      await this.repository.createAuditLog({
        userId,
        action,
        channel,
        outcome,
        ipAddress: metadata.ipAddress,
        userAgent: metadata.userAgent,
        metadata: extra,
      });
    } catch (error) {
      logger.error(
        { event: "verification.audit.failed", action, channel, err: error },
        "Failed to persist verification audit event",
      );
    }
  }

  private async withLock<T>(
    channel: VerificationChannel,
    userId: string,
    fn: () => Promise<T>,
  ): Promise<T> {
    const lockKey = CACHE_KEYS.verification.lock(channel, userId);
    let acquired: boolean;
    try {
      acquired = await redisSetNxEx(lockKey, LOCK_TTL_SECONDS, "1");
    } catch {
      throw serviceUnavailable(VERIFICATION_ERROR_MESSAGES.REDIS_UNAVAILABLE);
    }

    if (!acquired) {
      throw tooManyRequests(VERIFICATION_ERROR_MESSAGES.CONCURRENT_REQUEST);
    }

    try {
      return await fn();
    } finally {
      await redisDel(lockKey).catch(() => undefined);
    }
  }

  private async enforceSendLimits(
    channel: VerificationChannel,
    userId: string,
    destination: string,
    metadata: AuthRequestMetadata,
  ): Promise<void> {
    const cooldownKey = CACHE_KEYS.verification.cooldown(channel, userId);
    const cooldownTtl = await redisTtl(cooldownKey);
    if (cooldownTtl > 0) {
      throw tooManyRequests(VERIFICATION_ERROR_MESSAGES.RESEND_COOLDOWN, {
        retryAfterSeconds: cooldownTtl,
      });
    }

    const windowSeconds = env.OTP_RATE_LIMIT_WINDOW_SECONDS;
    const maxRequests = env.OTP_RATE_LIMIT_MAX_REQUESTS;

    const userKey = CACHE_KEYS.verification.rateLimitUser(channel, userId);
    const userCount = await redisIncr(userKey);
    if (userCount === 1) {
      await redisExpire(userKey, windowSeconds);
    }
    if (userCount > maxRequests) {
      throw tooManyRequests(VERIFICATION_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED);
    }

    const destKey = CACHE_KEYS.verification.rateLimitDestination(
      channel,
      hashIdentifier(`${channel}:${destination}`),
    );
    const destCount = await redisIncr(destKey);
    if (destCount === 1) {
      await redisExpire(destKey, windowSeconds);
    }
    if (destCount > maxRequests) {
      throw tooManyRequests(VERIFICATION_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED);
    }

    if (metadata.ipAddress) {
      const ipKey = CACHE_KEYS.verification.rateLimitIp(
        channel,
        hashIdentifier(metadata.ipAddress),
      );
      const ipCount = await redisIncr(ipKey);
      if (ipCount === 1) {
        await redisExpire(ipKey, windowSeconds);
      }
      if (ipCount > env.OTP_IP_RATE_LIMIT_MAX_REQUESTS) {
        throw tooManyRequests(VERIFICATION_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED);
      }
    }
  }

  async sendEmailVerification(
    userId: string,
    metadata: AuthRequestMetadata,
  ): Promise<SendVerificationResult> {
    this.assertRedisReady();

    return this.withLock(VerificationChannel.EMAIL, userId, async () => {
      const user = await this.repository.findUserById(userId);
      if (!user || user.status !== UserStatus.ACTIVE) {
        throw notFoundError("User not found.");
      }

      if (user.emailVerified || user.emailVerifiedAt) {
        throw badRequest(VERIFICATION_ERROR_MESSAGES.EMAIL_ALREADY_VERIFIED);
      }

      const destination = user.email.trim().toLowerCase();
      await this.enforceSendLimits(
        VerificationChannel.EMAIL,
        userId,
        destination,
        metadata,
      );

      await this.safeAudit(
        userId,
        VERIFICATION_AUDIT_ACTIONS.EMAIL_VERIFICATION_REQUESTED,
        VerificationChannel.EMAIL,
        "REQUESTED",
        metadata,
        { destination: maskDestination("EMAIL", destination) },
      );

      return this.issueAndDeliverOtp({
        userId,
        channel: VerificationChannel.EMAIL,
        destination,
        recipientName: user.firstName,
        metadata,
      });
    });
  }

  async sendPhoneVerification(
    userId: string,
    rawPhone: string | undefined,
    metadata: AuthRequestMetadata,
  ): Promise<SendVerificationResult> {
    this.assertRedisReady();

    return this.withLock(VerificationChannel.PHONE, userId, async () => {
      const user = await this.repository.findUserById(userId);
      if (!user || user.status !== UserStatus.ACTIVE) {
        throw notFoundError("User not found.");
      }

      const targetRaw = rawPhone ?? user.phone ?? "";
      if (!targetRaw.trim()) {
        throw badRequest(VERIFICATION_ERROR_MESSAGES.PHONE_REQUIRED);
      }

      const destination = normalizePhoneNumber(
        targetRaw,
        env.DEFAULT_PHONE_COUNTRY_CODE,
      );

      if (
        user.phone === destination &&
        (user.phoneVerified || user.phoneVerifiedAt)
      ) {
        throw badRequest(VERIFICATION_ERROR_MESSAGES.PHONE_ALREADY_VERIFIED);
      }

      const existingOwner = await this.repository.findUserByPhone(destination);
      if (existingOwner && existingOwner.id !== userId) {
        throw conflict(VERIFICATION_ERROR_MESSAGES.PHONE_ALREADY_IN_USE);
      }

      await this.enforceSendLimits(
        VerificationChannel.PHONE,
        userId,
        destination,
        metadata,
      );

      await this.safeAudit(
        userId,
        VERIFICATION_AUDIT_ACTIONS.PHONE_VERIFICATION_REQUESTED,
        VerificationChannel.PHONE,
        "REQUESTED",
        metadata,
        { destination: maskDestination("PHONE", destination) },
      );

      return this.issueAndDeliverOtp({
        userId,
        channel: VerificationChannel.PHONE,
        destination,
        recipientName: user.firstName,
        metadata,
      });
    });
  }

  private async issueAndDeliverOtp(params: {
    userId: string;
    channel: VerificationChannel;
    destination: string;
    recipientName: string | null;
    metadata: AuthRequestMetadata;
  }): Promise<SendVerificationResult> {
    const { userId, channel, destination, recipientName, metadata } = params;
    const expirySeconds = env.OTP_EXPIRY_SECONDS;
    const maxAttempts = env.OTP_MAX_ATTEMPTS;
    const cooldownSeconds = env.OTP_RESEND_COOLDOWN_SECONDS;
    const expiresAt = new Date(Date.now() + expirySeconds * 1000);
    const otp = generateOtp(env.OTP_LENGTH);
    const otpHash = hashOtp(otp, channel, destination);
    const masked = maskDestination(channel, destination);

    // Invalidate any previous pending OTPs before creating the new one.
    await this.repository.supersedePendingRecords(userId, channel);
    const record = await this.repository.createRecord({
      userId,
      type: channel,
      destination,
      otpHash,
      maxAttempts,
      expiresAt,
    });

    const otpKey = CACHE_KEYS.verification.otp(channel, userId);
    const cooldownKey = CACHE_KEYS.verification.cooldown(channel, userId);
    const payload: RedisOtpPayload = {
      recordId: record.id,
      destination,
      otpHash,
      attempts: 0,
      maxAttempts,
      expiresAt: expiresAt.toISOString(),
    };

    try {
      await redisSetEx(otpKey, expirySeconds, JSON.stringify(payload));
      await redisSetEx(cooldownKey, cooldownSeconds, "1");
    } catch {
      await this.repository
        .updateRecordStatus(record.id, VerificationStatus.FAILED)
        .catch(() => undefined);
      throw serviceUnavailable(VERIFICATION_ERROR_MESSAGES.REDIS_UNAVAILABLE);
    }

    const expiresInMinutes = Math.max(1, Math.ceil(expirySeconds / 60));

    try {
      if (channel === VerificationChannel.EMAIL) {
        await this.notifications.sendEmailVerificationOtp({
          destination,
          otp,
          expiresInMinutes,
          recipientName,
        });
      } else {
        await this.notifications.sendPhoneVerificationOtp({
          destination,
          otp,
          expiresInMinutes,
          recipientName,
        });
      }
    } catch (error) {
      // Clean up temporary OTP state so the user can retry once provider recovers.
      await Promise.all([
        redisDel(otpKey).catch(() => undefined),
        redisDel(cooldownKey).catch(() => undefined),
        this.repository
          .updateRecordStatus(record.id, VerificationStatus.FAILED)
          .catch(() => undefined),
      ]);

      const failedAction =
        channel === VerificationChannel.EMAIL
          ? VERIFICATION_AUDIT_ACTIONS.EMAIL_VERIFICATION_FAILED
          : VERIFICATION_AUDIT_ACTIONS.PHONE_VERIFICATION_FAILED;
      await this.safeAudit(userId, failedAction, channel, "FAILURE", metadata, {
        destination: masked,
        reason: "delivery_failed",
      });
      throw error;
    }

    const sentAction =
      channel === VerificationChannel.EMAIL
        ? VERIFICATION_AUDIT_ACTIONS.EMAIL_VERIFICATION_SENT
        : VERIFICATION_AUDIT_ACTIONS.PHONE_VERIFICATION_SENT;
    await this.safeAudit(userId, sentAction, channel, "SUCCESS", metadata, {
      destination: masked,
    });

    return {
      channel,
      maskedDestination: masked,
      expiresInSeconds: expirySeconds,
      resendCooldownSeconds: cooldownSeconds,
      message:
        channel === VerificationChannel.EMAIL
          ? VERIFICATION_SUCCESS_MESSAGES.EMAIL_OTP_SENT
          : VERIFICATION_SUCCESS_MESSAGES.PHONE_OTP_SENT,
    };
  }

  async verifyEmailOtp(
    userId: string,
    otp: string,
    metadata: AuthRequestMetadata,
  ): Promise<VerifyOtpResult> {
    this.assertRedisReady();
    return this.verifyOtp({
      userId,
      channel: VerificationChannel.EMAIL,
      otp,
      metadata,
    });
  }

  async verifyPhoneOtp(
    userId: string,
    otp: string,
    metadata: AuthRequestMetadata,
  ): Promise<VerifyOtpResult> {
    this.assertRedisReady();
    return this.verifyOtp({
      userId,
      channel: VerificationChannel.PHONE,
      otp,
      metadata,
    });
  }

  private async verifyOtp(params: {
    userId: string;
    channel: VerificationChannel;
    otp: string;
    metadata: AuthRequestMetadata;
  }): Promise<VerifyOtpResult> {
    const { userId, channel, otp, metadata } = params;

    return this.withLock(channel, userId, async () => {
      const user = await this.repository.findUserById(userId);
      if (!user || user.status !== UserStatus.ACTIVE) {
        throw notFoundError("User not found.");
      }

      const otpKey = CACHE_KEYS.verification.otp(channel, userId);
      let raw: string | null;
      try {
        raw = await redisGet(otpKey);
      } catch {
        throw serviceUnavailable(VERIFICATION_ERROR_MESSAGES.REDIS_UNAVAILABLE);
      }

      const failAction =
        channel === VerificationChannel.EMAIL
          ? VERIFICATION_AUDIT_ACTIONS.EMAIL_VERIFICATION_FAILED
          : VERIFICATION_AUDIT_ACTIONS.PHONE_VERIFICATION_FAILED;

      if (!raw) {
        await this.safeAudit(userId, failAction, channel, "FAILURE", metadata, {
          reason: "missing_or_expired",
        });
        throw badRequest(VERIFICATION_ERROR_MESSAGES.INVALID_OR_EXPIRED_OTP);
      }

      let payload: RedisOtpPayload;
      try {
        payload = JSON.parse(raw) as RedisOtpPayload;
      } catch {
        await redisDel(otpKey).catch(() => undefined);
        throw badRequest(VERIFICATION_ERROR_MESSAGES.INVALID_OR_EXPIRED_OTP);
      }

      const now = new Date();
      const expiresAt = new Date(payload.expiresAt);
      if (Number.isNaN(expiresAt.getTime()) || expiresAt <= now) {
        await redisDel(otpKey).catch(() => undefined);
        await this.repository
          .updateRecordStatus(payload.recordId, VerificationStatus.EXPIRED)
          .catch(() => undefined);
        await this.safeAudit(userId, failAction, channel, "FAILURE", metadata, {
          reason: "expired",
        });
        throw badRequest(VERIFICATION_ERROR_MESSAGES.INVALID_OR_EXPIRED_OTP);
      }

      if (payload.attempts >= payload.maxAttempts) {
        await redisDel(otpKey).catch(() => undefined);
        await this.repository
          .updateRecordStatus(payload.recordId, VerificationStatus.FAILED, {
            attempts: payload.attempts,
          })
          .catch(() => undefined);
        await this.safeAudit(userId, failAction, channel, "FAILURE", metadata, {
          reason: "max_attempts_exceeded",
        });
        throw tooManyRequests(VERIFICATION_ERROR_MESSAGES.MAX_ATTEMPTS_EXCEEDED);
      }

      const isValid = verifyOtpHash(
        otp,
        channel,
        payload.destination,
        payload.otpHash,
      );

      if (!isValid) {
        const nextAttempts = payload.attempts + 1;
        if (nextAttempts >= payload.maxAttempts) {
          await redisDel(otpKey).catch(() => undefined);
          await this.repository
            .updateRecordStatus(payload.recordId, VerificationStatus.FAILED, {
              attempts: nextAttempts,
            })
            .catch(() => undefined);
          await this.safeAudit(
            userId,
            failAction,
            channel,
            "FAILURE",
            metadata,
            { reason: "max_attempts_exceeded" },
          );
          throw tooManyRequests(
            VERIFICATION_ERROR_MESSAGES.MAX_ATTEMPTS_EXCEEDED,
          );
        }

        const remainingSeconds = Math.max(
          1,
          Math.ceil((expiresAt.getTime() - now.getTime()) / 1000),
        );
        payload.attempts = nextAttempts;
        await redisSetEx(otpKey, remainingSeconds, JSON.stringify(payload));
        await this.repository
          .incrementAttempts(payload.recordId)
          .catch(() => undefined);
        await this.safeAudit(userId, failAction, channel, "FAILURE", metadata, {
          reason: "invalid_otp",
          attempts: nextAttempts,
        });
        throw badRequest(VERIFICATION_ERROR_MESSAGES.INVALID_OR_EXPIRED_OTP);
      }

      // OTP matches — consume immediately before returning to prevent reuse.
      if (channel === VerificationChannel.EMAIL) {
        if (user.email.trim().toLowerCase() !== payload.destination) {
          await redisDel(otpKey).catch(() => undefined);
          throw badRequest(VERIFICATION_ERROR_MESSAGES.INVALID_OR_EXPIRED_OTP);
        }

        const updatedUser = await this.repository.markEmailVerified(
          userId,
          payload.recordId,
          now,
        );
        await redisDel(otpKey).catch(() => undefined);
        await redisDel(
          CACHE_KEYS.verification.cooldown(channel, userId),
        ).catch(() => undefined);

        if (!updatedUser) {
          throw badRequest(VERIFICATION_ERROR_MESSAGES.INVALID_OR_EXPIRED_OTP);
        }

        await invalidateCacheKeys(CACHE_KEYS.users.profile(userId));
        await this.safeAudit(
          userId,
          VERIFICATION_AUDIT_ACTIONS.EMAIL_VERIFIED,
          channel,
          "SUCCESS",
          metadata,
          { destination: maskDestination("EMAIL", payload.destination) },
        );

        return {
          channel,
          verified: true,
          verifiedAt: now,
          message: VERIFICATION_SUCCESS_MESSAGES.EMAIL_VERIFIED,
          user: toUserResponseDTO(updatedUser),
        };
      }

      // PHONE channel: re-check uniqueness inside verification completion
      const existingOwner = await this.repository.findUserByPhone(
        payload.destination,
      );
      if (existingOwner && existingOwner.id !== userId) {
        await redisDel(otpKey).catch(() => undefined);
        throw conflict(VERIFICATION_ERROR_MESSAGES.PHONE_ALREADY_IN_USE);
      }

      let updatedUser;
      try {
        updatedUser = await this.repository.markPhoneVerified(
          userId,
          payload.recordId,
          payload.destination,
          hashIdentifier(payload.destination),
          now,
        );
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          throw conflict(VERIFICATION_ERROR_MESSAGES.PHONE_ALREADY_IN_USE);
        }
        throw error;
      }

      await redisDel(otpKey).catch(() => undefined);
      await redisDel(CACHE_KEYS.verification.cooldown(channel, userId)).catch(
        () => undefined,
      );

      if (!updatedUser) {
        throw badRequest(VERIFICATION_ERROR_MESSAGES.INVALID_OR_EXPIRED_OTP);
      }

      await invalidateCacheKeys(CACHE_KEYS.users.profile(userId));
      await this.safeAudit(
        userId,
        VERIFICATION_AUDIT_ACTIONS.PHONE_VERIFIED,
        channel,
        "SUCCESS",
        metadata,
        { destination: maskDestination("PHONE", payload.destination) },
      );

      return {
        channel,
        verified: true,
        verifiedAt: now,
        message: VERIFICATION_SUCCESS_MESSAGES.PHONE_VERIFIED,
        user: toUserResponseDTO(updatedUser),
      };
    });
  }

  /**
   * Attempts to send the initial registration email OTP without failing account creation
   * if email delivery or Redis is temporarily unavailable.
   */
  async sendRegistrationEmailOtpBestEffort(
    userId: string,
    metadata: AuthRequestMetadata,
  ): Promise<SendVerificationResult | null> {
    if (!isRedisReady() || !this.notifications.isEmailConfigured()) {
      logger.warn(
        {
          event: "auth.registration.email_otp_skipped",
          userId,
          redisReady: isRedisReady(),
          emailConfigured: this.notifications.isEmailConfigured(),
        },
        "Skipping automatic registration email OTP because Redis or SMTP is not configured",
      );
      return null;
    }

    try {
      return await this.sendEmailVerification(userId, metadata);
    } catch (error) {
      logger.warn(
        {
          event: "auth.registration.email_otp_failed",
          userId,
          err: error,
        },
        "Automatic registration email OTP failed; user can resend later",
      );
      return null;
    }
  }
}
