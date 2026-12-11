import { createHash, randomBytes } from "node:crypto";
import jwt, { JsonWebTokenError } from "jsonwebtoken";
import { AUTH_ERROR_MESSAGES } from "../constants";
import { unauthorized } from "../errors/http-errors";
import { authEnvironment } from "../../config/env";

const JWT_ISSUER = "ecommerce-backend";
const JWT_AUDIENCE = "ecommerce-api";

export function createAccessToken(userId: string) {
  return {
    token: jwt.sign(
      { sub: userId },
      authEnvironment.JWT_ACCESS_SECRET,
      {
        expiresIn: authEnvironment.JWT_ACCESS_TTL_SECONDS,
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      },
    ),
    expiresIn: authEnvironment.JWT_ACCESS_TTL_SECONDS,
  };
}

export function verifyAccessToken(token: string): { userId: string } {
  try {
    const payload = jwt.verify(token, authEnvironment.JWT_ACCESS_SECRET, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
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
  return randomBytes(48).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}