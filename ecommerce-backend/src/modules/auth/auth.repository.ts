import {
  AuthTokenType,
  PrismaClient,
} from "../../../generated/prisma";

export interface NewRefreshToken {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  userAgent: string | null;
  ipAddress: string | null;
}

export class AuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  createRefreshToken(token: NewRefreshToken) {
    return this.prisma.authToken.create({
      data: {
        ...token,
        type: AuthTokenType.REFRESH_TOKEN,
      },
      select: { id: true, userId: true, expiresAt: true },
    });
  }

  findRefreshToken(tokenHash: string) {
    return this.prisma.authToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        type: true,
        expiresAt: true,
        revokedAt: true,
        user: {
          select: {
            status: true,
            roles: {
              select: {
                role: {
                  select: {
                    name: true,
                  },
                },
              },
            },
          },
        },
      },
    });
  }

  revokeRefreshToken(tokenHash: string, revokedAt: Date) {
    return this.prisma.authToken.updateMany({
      where: {
        tokenHash,
        type: AuthTokenType.REFRESH_TOKEN,
        revokedAt: null,
      },
      data: { revokedAt },
    });
  }

  revokeAllUserTokens(userId: string, revokedAt: Date) {
    return this.prisma.authToken.updateMany({
      where: {
        userId,
        type: AuthTokenType.REFRESH_TOKEN,
        revokedAt: null,
      },
      data: { revokedAt },
    });
  }

  rotateRefreshToken(
    currentTokenHash: string,
    replacement: NewRefreshToken,
    now: Date,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.authToken.findUnique({
        where: { tokenHash: currentTokenHash },
        select: {
          id: true,
          type: true,
          expiresAt: true,
          revokedAt: true,
        },
      });

      if (
        !current ||
        current.type !== AuthTokenType.REFRESH_TOKEN ||
        current.revokedAt ||
        current.expiresAt <= now
      ) {
        return false;
      }

      const revoked = await tx.authToken.updateMany({
        where: {
          id: current.id,
          type: AuthTokenType.REFRESH_TOKEN,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: { revokedAt: now },
      });
      if (revoked.count !== 1) {
        return false;
      }

      await tx.authToken.create({
        data: {
          ...replacement,
          type: AuthTokenType.REFRESH_TOKEN,
        },
      });
      return true;
    });
  }
}
