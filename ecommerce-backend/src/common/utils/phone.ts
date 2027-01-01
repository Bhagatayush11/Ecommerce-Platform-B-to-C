import { APP_CONSTANTS, VERIFICATION_ERROR_MESSAGES } from "../constants";
import { badRequest } from "../errors/http-errors";

const E164_REGEX = /^\+[1-9]\d{6,14}$/;
const DIGITS_ONLY_REGEX = /^\d+$/;

/**
 * Normalizes a phone number into E.164 international format (+<country><number>).
 * Strips spaces, dashes, dots, and parentheses.
 * If no leading "+" is present, prepends `defaultCountryCode` (default from env/constants).
 */
export function normalizePhoneNumber(
  raw: string,
  defaultCountryCode: string = APP_CONSTANTS.DEFAULT_PHONE_COUNTRY_CODE,
): string {
  const cleaned = raw.trim().replace(/[\s\-().]/g, "");
  if (!cleaned) {
    throw badRequest(VERIFICATION_ERROR_MESSAGES.PHONE_INVALID);
  }

  let candidate: string;
  if (cleaned.startsWith("+")) {
    candidate = cleaned;
  } else if (cleaned.startsWith("00")) {
    candidate = `+${cleaned.slice(2)}`;
  } else if (DIGITS_ONLY_REGEX.test(cleaned)) {
    const normalizedPrefix = defaultCountryCode.startsWith("+")
      ? defaultCountryCode
      : `+${defaultCountryCode}`;
    candidate = `${normalizedPrefix}${cleaned.replace(/^0+/, "")}`;
  } else {
    throw badRequest(VERIFICATION_ERROR_MESSAGES.PHONE_INVALID);
  }

  if (!E164_REGEX.test(candidate)) {
    throw badRequest(VERIFICATION_ERROR_MESSAGES.PHONE_INVALID);
  }

  return candidate;
}

export function isValidE164Phone(value: string): boolean {
  return E164_REGEX.test(value);
}

export function tryNormalizePhoneNumber(
  raw: string,
  defaultCountryCode: string = APP_CONSTANTS.DEFAULT_PHONE_COUNTRY_CODE,
): string | null {
  try {
    return normalizePhoneNumber(raw, defaultCountryCode);
  } catch {
    return null;
  }
}
