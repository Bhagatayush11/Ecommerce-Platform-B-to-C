import {
  CURRENCY_DECIMALS,
  PAYMENT_ERROR_MESSAGES,
  PROVIDER_SUPPORTED_CURRENCIES,
  type PaymentProviderCode,
} from "../../common/constants";
import { badRequest } from "../../common/errors/http-errors";

export function normalizeCurrency(currency: string): string {
  return currency.trim().toUpperCase();
}

export function getCurrencyDecimals(currency: string): number {
  const normalized = normalizeCurrency(currency);
  const decimals = CURRENCY_DECIMALS[normalized];
  if (decimals === undefined) {
    throw badRequest(PAYMENT_ERROR_MESSAGES.UNSUPPORTED_CURRENCY);
  }
  return decimals;
}

export function assertProviderSupportsCurrency(
  provider: PaymentProviderCode,
  currency: string,
): void {
  const normalized = normalizeCurrency(currency);
  const supported = PROVIDER_SUPPORTED_CURRENCIES[provider];
  if (!supported || !supported.includes(normalized)) {
    throw badRequest(PAYMENT_ERROR_MESSAGES.UNSUPPORTED_CURRENCY);
  }
}

/**
 * Converts a decimal currency string (e.g. "199.50") to exact integer minor units (BigInt)
 * without using IEEE-754 floating-point arithmetic.
 */
export function decimalToMinorUnits(amount: string, currency: string): bigint {
  const decimals = getCurrencyDecimals(currency);
  const trimmed = amount.trim();
  const match = /^(\d+)(?:\.(\d+))?$/.exec(trimmed);
  if (!match) {
    throw badRequest(PAYMENT_ERROR_MESSAGES.INVALID_AMOUNT);
  }

  const wholePart = match[1];
  const fractionPart = match[2] ?? "";
  if (fractionPart.length > decimals) {
    throw badRequest(PAYMENT_ERROR_MESSAGES.INVALID_AMOUNT);
  }

  const paddedFraction = fractionPart.padEnd(decimals, "0");
  const combined = `${wholePart}${paddedFraction}`;
  const value = BigInt(combined);
  if (value <= 0n) {
    throw badRequest(PAYMENT_ERROR_MESSAGES.INVALID_AMOUNT);
  }
  return value;
}

/**
 * Converts integer minor units (number or bigint) to a normalized decimal string
 * using currency-specific precision (e.g. 19950 INR -> "199.50", 500 JPY -> "500").
 */
export function minorUnitsToDecimal(
  minorUnits: number | bigint,
  currency: string,
): string {
  const decimals = getCurrencyDecimals(currency);
  const raw = typeof minorUnits === "bigint" ? minorUnits : BigInt(Math.trunc(minorUnits));
  const negative = raw < 0n;
  const abs = negative ? -raw : raw;

  if (decimals === 0) {
    return `${negative ? "-" : ""}${abs.toString()}`;
  }

  const divisor = 10n ** BigInt(decimals);
  const whole = abs / divisor;
  const fraction = (abs % divisor).toString().padStart(decimals, "0");
  return `${negative ? "-" : ""}${whole.toString()}.${fraction}`;
}

export function decimalStringsEqual(
  a: string,
  b: string,
  currency: string,
): boolean {
  return decimalToMinorUnits(a, currency) === decimalToMinorUnits(b, currency);
}

export function headerValue(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string | undefined {
  const lower = name.toLowerCase();
  const value = headers[lower] ?? headers[name];
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

export interface ExtractedProviderError {
  code: string | null;
  message: string;
  statusCode: number | null;
}

/**
 * Extracts safe, structured error metadata from gateway SDK errors.
 * Razorpay SDK rejects with plain objects ({ statusCode, error: { code, description } })
 * rather than Error instances; never returns secrets or raw request headers.
 */
export function extractProviderError(error: unknown): ExtractedProviderError {
  if (error instanceof Error) {
    const maybeCode =
      "code" in error && typeof error.code === "string" ? error.code : null;
    const maybeStatus =
      "statusCode" in error && typeof error.statusCode === "number"
        ? error.statusCode
        : null;
    return {
      code: maybeCode,
      message: error.message.slice(0, 500),
      statusCode: maybeStatus,
    };
  }

  if (typeof error === "object" && error !== null) {
    const obj = error as Record<string, unknown>;
    const statusCode =
      typeof obj.statusCode === "number" ? obj.statusCode : null;

    if (typeof obj.error === "object" && obj.error !== null) {
      const inner = obj.error as Record<string, unknown>;
      const code = typeof inner.code === "string" ? inner.code : null;
      const description =
        typeof inner.description === "string"
          ? inner.description
          : typeof inner.reason === "string"
            ? inner.reason
            : typeof inner.message === "string"
              ? inner.message
              : null;
      if (description || code) {
        return {
          code,
          message: (description ?? code ?? "Provider request failed").slice(
            0,
            500,
          ),
          statusCode,
        };
      }
    }

    const code = typeof obj.code === "string" ? obj.code : null;
    const message =
      typeof obj.description === "string"
        ? obj.description
        : typeof obj.message === "string"
          ? obj.message
          : null;
    if (message || code) {
      return {
        code,
        message: (message ?? code ?? "Provider request failed").slice(0, 500),
        statusCode,
      };
    }
  }

  return {
    code: null,
    message: "Provider request failed",
    statusCode: null,
  };
}
