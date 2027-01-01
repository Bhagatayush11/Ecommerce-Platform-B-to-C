import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "../../config/env";

function getOtpSigningKey(): string {
  if (env.OTP_HMAC_SECRET) {
    return env.OTP_HMAC_SECRET;
  }
  return createHmac("sha256", env.JWT_ACCESS_SECRET)
    .update("ecommerce-otp-signing-key-v1")
    .digest("hex");
}

/**
 * Generates a cryptographically secure numeric OTP of the requested length.
 */
export function generateOtp(length: number = env.OTP_LENGTH): string {
  if (!Number.isInteger(length) || length < 4 || length > 10) {
    throw new RangeError("OTP length must be an integer between 4 and 10");
  }
  const min = 10 ** (length - 1);
  const max = 10 ** length;
  return randomInt(min, max).toString();
}

/**
 * Computes a domain-separated HMAC-SHA-256 hash of an OTP bound to its channel
 * and destination so hashes cannot be replayed across users or channels.
 */
export function hashOtp(
  otp: string,
  channel: "EMAIL" | "PHONE",
  destination: string,
): string {
  const key = getOtpSigningKey();
  return createHmac("sha256", key)
    .update(`${channel}:${destination.trim().toLowerCase()}:${otp}`)
    .digest("hex");
}

/**
 * Compares a candidate OTP against its stored HMAC hash in constant time.
 */
export function verifyOtpHash(
  otp: string,
  channel: "EMAIL" | "PHONE",
  destination: string,
  expectedHash: string,
): boolean {
  if (!expectedHash) {
    return false;
  }
  const actualHex = hashOtp(otp, channel, destination);
  const actualBuffer = Buffer.from(actualHex, "hex");
  const expectedBuffer = Buffer.from(expectedHash, "hex");
  if (actualBuffer.length !== expectedBuffer.length) {
    return false;
  }
  return timingSafeEqual(actualBuffer, expectedBuffer);
}

/**
 * Masks an email address or phone number for safe display in responses and audit metadata.
 */
export function maskDestination(
  channel: "EMAIL" | "PHONE",
  destination: string,
): string {
  const trimmed = destination.trim();
  if (channel === "EMAIL") {
    const atIndex = trimmed.indexOf("@");
    if (atIndex <= 0) return "***";
    const local = trimmed.slice(0, atIndex);
    const domain = trimmed.slice(atIndex + 1);
    const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
    return `${visible}***@${domain}`;
  }

  if (trimmed.length <= 4) return "****";
  return `${trimmed.slice(0, Math.min(3, trimmed.length - 4))}${"*".repeat(
    Math.max(2, trimmed.length - 7),
  )}${trimmed.slice(-4)}`;
}
