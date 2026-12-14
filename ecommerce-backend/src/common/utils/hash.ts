import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { APP_CONSTANTS } from "../constants";

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, APP_CONSTANTS.PASSWORD_HASH_ROUNDS);
}

export function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function hashIdentifier(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}