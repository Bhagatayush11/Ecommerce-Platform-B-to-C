import {
  Prisma,
  PrismaClient,
  VerificationChannel,
  VerificationStatus,
} from "../../../generated/prisma";
import { userSafeSelect } from "../users/user.select";

export interface CreateVerificationRecordInput {
  userId: string;
  type: VerificationChannel;
  destination: string;
  otpHash: string;
  maxAttempts: number;
  expiresAt: Date;
}

export interface CreateUserAuditLogInput {
  userId: string | null;
  action: string;
  channel?: string | null;
  outcome: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Prisma.InputJsonValue | null;
}

export class VerificationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findUserById(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        firstName: true,
        email: true,
        emailVerified: true,
        emailVerifiedAt: true,
        phone: true,
        phoneVerified: true,
        phoneVerifiedAt: true,
        status: true,
      },
    });
  }

  findUserByPhone(phone: string) {
    return this.prisma.user.findUnique({
      where: { phone },
      select: { id: true, phone: true },
    });
  }

  supersedePendingRecords(
    userId: string,
    type: VerificationChannel,
  ) {
    return this.prisma.verificationRecord.updateMany({
      where: {
        userId,
        type,
        status: VerificationStatus.PENDING,
      },
      data: {
        status: VerificationStatus.SUPERSEDED,
      },
    });
  }

  createRecord(input: CreateVerificationRecordInput) {
    return this.prisma.verificationRecord.create({
      data: {
        userId: input.userId,
        type: input.type,
        destination: input.destination,
        otpHash: input.otpHash,
        maxAttempts: input.maxAttempts,
        expiresAt: input.expiresAt,
        status: VerificationStatus.PENDING,
      },
      select: {
        id: true,
        userId: true,
        type: true,
        destination: true,
        status: true,
        attempts: true,
        maxAttempts: true,
        expiresAt: true,
        createdAt: true,
      },
    });
  }

  updateRecordStatus(
    recordId: string,
    status: VerificationStatus,
    extra: { attempts?: number; verifiedAt?: Date | null } = {},
  ) {
    return this.prisma.verificationRecord.update({
      where: { id: recordId },
      data: {
        status,
        ...(extra.attempts !== undefined ? { attempts: extra.attempts } : {}),
        ...(extra.verifiedAt !== undefined
          ? { verifiedAt: extra.verifiedAt }
          : {}),
      },
    });
  }

  incrementAttempts(recordId: string) {
    return this.prisma.verificationRecord.update({
      where: { id: recordId },
      data: {
        attempts: { increment: 1 },
      },
      select: { id: true, attempts: true, maxAttempts: true },
    });
  }

  markEmailVerified(
    userId: string,
    recordId: string,
    verifiedAt: Date,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const updatedRecord = await tx.verificationRecord.updateMany({
        where: {
          id: recordId,
          userId,
          type: VerificationChannel.EMAIL,
          status: VerificationStatus.PENDING,
        },
        data: {
          status: VerificationStatus.VERIFIED,
          verifiedAt,
        },
      });
      if (updatedRecord.count !== 1) {
        return null;
      }

      const user = await tx.user.update({
        where: { id: userId },
        data: {
          emailVerified: true,
          emailVerifiedAt: verifiedAt,
        },
        select: userSafeSelect,
      });

      return user;
    });
  }

  markPhoneVerified(
    userId: string,
    recordId: string,
    phone: string,
    phoneHash: string,
    verifiedAt: Date,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const updatedRecord = await tx.verificationRecord.updateMany({
        where: {
          id: recordId,
          userId,
          type: VerificationChannel.PHONE,
          status: VerificationStatus.PENDING,
        },
        data: {
          status: VerificationStatus.VERIFIED,
          verifiedAt,
        },
      });
      if (updatedRecord.count !== 1) {
        return null;
      }

      const user = await tx.user.update({
        where: { id: userId },
        data: {
          phone,
          phoneHash,
          phoneVerified: true,
          phoneVerifiedAt: verifiedAt,
        },
        select: userSafeSelect,
      });

      return user;
    });
  }

  createAuditLog(input: CreateUserAuditLogInput) {
    return this.prisma.userAuditLog.create({
      data: {
        userId: input.userId,
        action: input.action,
        channel: input.channel ?? null,
        outcome: input.outcome,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        ...(input.metadata !== undefined && input.metadata !== null
          ? { metadata: input.metadata }
          : {}),
      },
      select: { id: true },
    });
  }
}
