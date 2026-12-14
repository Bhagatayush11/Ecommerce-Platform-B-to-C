import pino from "pino";
import { requestContext } from "../common/types/common";
import { env } from "./env";

const sensitiveTextPattern =
  /(?:mysql|postgres(?:ql)?|mongodb(?:\+srv)?|redis):\/\/[^\s"'<>]+|((?:authorization\s*[:=]\s*)?bearer\s+)[^\s,;]+|((?:password(?:hash)?|passwd|access[_-]?token|refresh[_-]?token|token|secret|api[_-]?key|key[_-]?(?:id|secret)|otp|reset[_-]?token)\s*[:=]\s*)["']?[^"'\s,;]+/gi;

const sensitiveProperties = [
  "password",
  "passwordHash",
  "passwd",
  "accessToken",
  "refreshToken",
  "token",
  "otp",
  "resetToken",
  "passwordResetToken",
  "apiKey",
  "api_key",
  "api-key",
  "secret",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
  "BOOTSTRAP_ADMIN_EMAIL",
  "BOOTSTRAP_ADMIN_PASSWORD",
  "jwt",
  "authorization",
  "cookie",
  "cookies",
  "set-cookie",
  "email",
  "phone",
  "firstName",
  "lastName",
  "fullName",
  "address",
  "addressLine1",
  "addressLine2",
  "fullAddress",
  "streetAddress",
  "databaseUrl",
  "DATABASE_URL",
  "redisUrl",
  "connectionString",
  "privateKey",
  "paymentCredentials",
  "razorpayKeyId",
  "razorpayKeySecret",
];

const sensitivePaths = sensitiveProperties.flatMap((property) =>
  Array.from({ length: 6 }, (_value, depth) =>
    [...Array.from({ length: depth }, () => "*"), property].join("."),
  ),
);

function sanitizeErrorText(value: string): string {
  return value.replace(
    sensitiveTextPattern,
    (match, bearerPrefix, keyPrefix) => {
      if (
        /^(?:mysql|postgres(?:ql)?|mongodb(?:\+srv)?|redis):\/\//i.test(match)
      ) {
        return "[REDACTED_DATABASE_URL]";
      }
      if (bearerPrefix) {
        return `${bearerPrefix}[REDACTED]`;
      }
      return `${keyPrefix}[REDACTED]`;
    },
  );
}

function serializeError(value: unknown) {
  if (value instanceof Error) {
    return {
      type: sanitizeErrorText(value.name),
      message: sanitizeErrorText(value.message),
      stack: value.stack ? sanitizeErrorText(value.stack) : undefined,
    };
  }

  if (typeof value === "object" && value !== null) {
    const error = value as {
      name?: unknown;
      message?: unknown;
      stack?: unknown;
    };
    return {
      type:
        typeof error.name === "string"
          ? sanitizeErrorText(error.name)
          : "Error",
      message:
        typeof error.message === "string"
          ? sanitizeErrorText(error.message)
          : "Unknown error",
      stack:
        typeof error.stack === "string"
          ? sanitizeErrorText(error.stack)
          : undefined,
    };
  }

  return {
    type: "Error",
    message:
      typeof value === "string" ? sanitizeErrorText(value) : "Unknown error",
  };
}

export interface LoggerOptions {
  environment?: string;
  level?: string;
  destination?: pino.DestinationStream;
}

export function getLoggerOptions(
  environment: string,
  level: string,
): pino.LoggerOptions {
  const loggerOptions: pino.LoggerOptions = {
    level,
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: sensitivePaths,
      censor: "[REDACTED]",
    },
    serializers: {
      err: serializeError,
    },
    mixin() {
      const requestId = requestContext.getStore()?.requestId;
      return requestId ? { requestId } : {};
    },
  };

  if (environment === "development") {
    loggerOptions.transport = {
      target: "pino-pretty",
      options: {
        colorize: true,
        translateTime: "SYS:standard",
        singleLine: true,
      },
    };
  }

  return loggerOptions;
}

export function createLogger(options: LoggerOptions = {}) {
  const environment = options.environment ?? env.NODE_ENV;
  const level = options.level ?? env.LOG_LEVEL;
  return pino(getLoggerOptions(environment, level), options.destination);
}

export const logger = createLogger();