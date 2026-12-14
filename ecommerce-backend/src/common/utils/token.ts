import { createHash, randomBytes } from "node:crypto";
import jwt, { JsonWebTokenError } from "jsonwebtoken";
import { APP_CONSTANTS, AUTH_ERROR_MESSAGES } from "../constants";
import { unauthorized } from "../errors/http-errors";
import { env } from "../../config/env";

export function createAccessToken(userId: string) {
  return {
    token: jwt.sign(
      { sub: userId },
      env.JWT_ACCESS_SECRET,
      {
        expiresIn: env.JWT_ACCESS_TTL_SECONDS,
        issuer: APP_CONSTANTS.JWT_ISSUER,
        audience: APP_CONSTANTS.JWT_AUDIENCE,
      },
    ),
    expiresIn: env.JWT_ACCESS_TTL_SECONDS,
  };
}

export function verifyAccessToken(token: string): { userId: string } {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      issuer: APP_CONSTANTS.JWT_ISSUER,
      audience: APP_CONSTANTS.JWT_AUDIENCE,
    });

    if (typeof payload === "string" || typeof payload.sub !== "string") {
      throw unauthorized(AUTH_ERROR_MESSAGES.INVALID_ACCESS_TOKEN);
    }

    return { userId: payload.sub };
  } catch (error) {
    if (error instanceof JsonWebTokenError) {
      throw unauthorized(AUTH_ERROR_MESSAGES.INVALID_ACCESS_TOKEN);
    }
    throw error;
  }
}

export function createRefreshToken(): string {
  return randomBytes(APP_CONSTANTS.REFRESH_TOKEN_BYTE_LENGTH).toString(
    "base64url",
  );
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}