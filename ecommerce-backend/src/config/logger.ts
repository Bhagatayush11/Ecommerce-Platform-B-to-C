import { mkdirSync } from "node:fs";
import { dirname, extname, resolve } from "node:path";
import pino from "pino";
import { requestContext } from "../common/types/common";
import { env } from "./env";

const PROJECT_ROOT = resolve(__dirname, "../..");
const LOG_TIME_ZONE = "Asia/Kolkata";

const sensitiveTextPattern =
  /(?:mysql|postgres(?:ql)?|mongodb(?:\+srv)?|redis):\/\/[^\s"'<>]+|((?:authorization\s*[:=]\s*)?bearer\s+)[^\s,;]+|((?:password(?:hash)?|passwd|access[_-]?token|refresh[_-]?token|token|secret|api[_-]?key|key[_-]?(?:id|secret)|otp|reset[_-]?token|email|phone|firstName|lastName|fullName|address|cookie)\s*[:=]\s*)["']?[^"'\s,;]+/gi;

const sensitiveProperties = [
  "password",
  "passwordHash",
  "passwd",
  "accessToken",
  "refreshToken",
  "token",
  "otp",
  "otpHash",
  "otp_hash",
  "verificationCode",
  "SMTP_PASS",
  "TWILIO_AUTH_TOKEN",
  "OTP_HMAC_SECRET",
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
  "razorpayWebhookSecret",
  "stripeSecretKey",
  "stripeWebhookSecret",
  "paypalClientSecret",
  "paypalWebhookId",
  "webhookSignature",
  "headers",
  "body",
  "requestBody",
  "responseBody",
  "query",
];

const sensitivePaths = sensitiveProperties.flatMap((property) =>
  Array.from({ length: 8 }, (_value, depth) =>
    [...Array.from({ length: depth }, () => "*"), property].join("."),
  ),
);

type LogRecord = Record<string, unknown> & {
  event?: unknown;
  level?: unknown;
  msg?: unknown;
  requestId?: unknown;
  source?: unknown;
  time?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeTerminalText(value: string): string {
  return value
    .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "")
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sanitizeErrorText(value: string): string {
  return value
    .replace(
      sensitiveTextPattern,
      (match, bearerPrefix, keyPrefix) => {
        if (
          /^(?:mysql|postgres(?:ql)?|mongodb(?:\+srv)?|redis):\/\//i.test(
            match,
          )
        ) {
          return "[REDACTED_DATABASE_URL]";
        }
        if (bearerPrefix) {
          return `${bearerPrefix}[REDACTED]`;
        }
        return `${keyPrefix}[REDACTED]`;
      },
    )
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED_EMAIL]")
    .replace(/\+?\d[\d ()-]{8,}\d/g, "[REDACTED_PHONE]");
}

function serializeError(value: unknown) {
  if (value instanceof Error) {
    return {
      type: sanitizeErrorText(value.name),
      message: sanitizeErrorText(value.message),
      stack: value.stack ? sanitizeErrorText(value.stack) : undefined,
    };
  }

  if (isRecord(value)) {
    return {
      type:
        typeof value.name === "string"
          ? sanitizeErrorText(value.name)
          : "Error",
      message:
        typeof value.message === "string"
          ? sanitizeErrorText(value.message)
          : "Unknown error",
      stack:
        typeof value.stack === "string"
          ? sanitizeErrorText(value.stack)
          : undefined,
    };
  }

  return {
    type: "Error",
    message:
      typeof value === "string" ? sanitizeErrorText(value) : "Unknown error",
  };
}

function formatTimestamp(value: unknown, fallback = new Date()): string {
  const date =
    typeof value === "number" || typeof value === "string"
      ? new Date(value)
      : fallback;
  const validDate = Number.isNaN(date.getTime()) ? fallback : date;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: LOG_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(validDate);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "00";

  return `${part("year")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")}:${part("second")}`;
}

function getLevelName(value: unknown): string {
  if (typeof value !== "number") return "INFO";
  if (value >= 60) return "FATAL";
  if (value >= 50) return "ERROR";
  if (value >= 40) return "WARN";
  if (value >= 30) return "INFO";
  if (value >= 20) return "DEBUG";
  return "TRACE";
}

function formatLevel(level: string, colorize: boolean): string {
  const padded = level.padEnd(5);
  if (!colorize) return padded;

  const colorByLevel: Record<string, number> = {
    TRACE: 90,
    DEBUG: 36,
    INFO: 32,
    WARN: 33,
    ERROR: 31,
    FATAL: 35,
  };
  return `\u001b[${colorByLevel[level] ?? 37}m${padded}\u001b[0m`;
}

export function describeHttpRequest(
  method: string,
  route: string,
  statusCode: number,
  aborted: boolean,
): string {
  const path = route.toLowerCase();
  if (aborted) return "Request aborted";

  if (statusCode >= 200 && statusCode < 300) {
    if (path.endsWith("/auth/login")) return "Login successful";
    if (path.endsWith("/auth/register")) return "Registration successful";
    if (path.endsWith("/auth/refresh")) return "Session refreshed";
    if (path.endsWith("/auth/logout")) return "Logout successful";
    if (
      (path.endsWith("/users/me") || path.endsWith("/admin/me")) &&
      method === "GET"
    ) {
      return "Profile fetched";
    }
    if (
      (path.endsWith("/users/me") || path.endsWith("/admin/me")) &&
      (method === "PATCH" || method === "PUT")
    ) {
      return "Profile updated";
    }
    if (path.endsWith("/admin/users")) return "Users fetched";
    if (path.endsWith("/admin/users/:id/status")) return "User status updated";
    if (path.endsWith("/admin/users/:id") && method === "GET") {
      return "User fetched";
    }
    if (path.endsWith("/users/:id") && method === "GET") {
      return "User fetched";
    }
    if (path.includes("/addresses")) {
      if (method === "POST") return "Address created";
      if (method === "PATCH" || method === "PUT") return "Address updated";
      if (method === "DELETE") return "Address deleted";
      return "Addresses fetched";
    }
    if (path.endsWith("/categories")) {
      if (method === "POST") return "Category created";
      if (method === "PATCH" || method === "PUT") return "Category updated";
      if (method === "DELETE") return "Category deleted";
      return "Categories fetched";
    }
    if (path.includes("/categories/") && method === "GET") {
      return "Category fetched";
    }
    if (
      path.includes("/categories/") &&
      (method === "PATCH" || method === "PUT")
    ) {
      return "Category updated";
    }
    if (path.includes("/categories/") && method === "DELETE") {
      return "Category deleted";
    }
    if (path.endsWith("/products")) {
      if (method === "POST") return "Product created";
      return "Products fetched";
    }
    if (path.includes("/products/featured") && method === "GET") {
      return "Featured products fetched";
    }
    if (path.includes("/products/") && method === "GET") {
      return "Product fetched";
    }
    if (
      path.includes("/products/") &&
      (method === "PATCH" || method === "PUT")
    ) {
      return "Product updated";
    }
    if (path.includes("/products/") && method === "DELETE") {
      return "Product archived";
    }
    if (path.includes("/orders")) {
      if (method === "POST") return "Order created";
      if (method === "PATCH" || method === "PUT") return "Order updated";
      if (method === "DELETE") return "Order cancelled";
      return "Orders fetched";
    }
    if (path.includes("/payments")) {
      return method === "POST" ? "Payment successful" : "Payment fetched";
    }

    if (method === "GET") return "Resource fetched";
    if (method === "POST") return "Resource created";
    if (method === "PATCH" || method === "PUT") return "Resource updated";
    if (method === "DELETE") return "Resource deleted";
    return "Request successful";
  }

  if (statusCode === 400 || statusCode === 422) return "Validation failed";
  if (statusCode === 401) {
    if (path.endsWith("/auth/login")) return "Login failed";
    if (path.endsWith("/auth/refresh")) return "Token refresh failed";
    if (path.endsWith("/auth/logout")) return "Logout failed";
    return "Access denied";
  }
  if (statusCode === 403) return "Access denied";
  if (statusCode === 404) return "Resource missing";
  if (statusCode === 409) {
    if (path.endsWith("/auth/register")) return "Registration failed";
    if (path.includes("/categories")) return "Category conflict";
    return "Conflict detected";
  }
  if (statusCode >= 500) {
    if (path.endsWith("/auth/login")) return "Login failed";
    if (path.endsWith("/auth/refresh")) return "Token refresh failed";
    if (path.endsWith("/auth/logout")) return "Logout failed";
    if (path.includes("/orders")) return "Order failed";
    if (path.includes("/payments")) return "Payment failed";
    if (path.includes("/categories")) return "Category failed";
    return "Request failed";
  }
  if (statusCode >= 400) return "Request rejected";
  return "Request successful";
}

export function formatTerminalLogRecord(
  value: unknown,
  options: { colorize?: boolean; fallbackDate?: Date } = {},
): string | undefined {
  if (!isRecord(value)) return undefined;
  const record = value as LogRecord;
  const event = typeof record.event === "string" ? record.event : "";
  const isHttpRequest =
    event === "http.request.completed" || event === "http.request.aborted";

  if (!isHttpRequest && typeof record.requestId === "string") {
    return undefined;
  }

  const colorize =
    options.colorize ?? (Boolean(process.stdout.isTTY) && !process.env.NO_COLOR);
  const level = getLevelName(record.level);
  const timestamp = formatTimestamp(record.time, options.fallbackDate);

  if (isHttpRequest) {
    const req = isRecord(record.req) ? record.req : {};

    const method =
      typeof req.method === "string"
        ? sanitizeTerminalText(req.method.toUpperCase())
        : "HTTP";
    const route =
      typeof req.url === "string"
        ? sanitizeTerminalText(req.url)
        : "/unknown";
    const source =
      record.source === "Postman" ||
      record.source === "Swagger" ||
      record.source === "Unknown"
        ? record.source
        : "Unknown";
    const res = isRecord(record.res) ? record.res : {};
    const statusCode =
      typeof res.statusCode === "number" ? res.statusCode : 500;
    const description = describeHttpRequest(
      method,
      route,
      statusCode,
      event === "http.request.aborted",
    );

    const methodLabel = `[${method}]`.padEnd(7);
    return `[${timestamp}] ${formatLevel(level, colorize)} ${methodLabel} ${route.padEnd(24)} [${source}] ${description}`;
  }

  const rawMessage =
    typeof record.msg === "string" ? sanitizeErrorText(record.msg) : "System event";
  const description =
    sanitizeTerminalText(rawMessage) || "System event";
  const details = [
    ["port", record.port],
    ["code", record.code],
    ["errorCode", record.errorCode],
    ["errorName", record.errorName],
    ["environment", record.environment],
    ["clusterStatus", record.clusterStatus],
  ]
    .filter(([, value]) => typeof value === "string" || typeof value === "number")
    .map(([key, value]) => `${key}=${sanitizeTerminalText(String(value))}`)
    .join(" ");
  return `[${timestamp}] ${formatLevel(level, colorize)} [APP] ${description}${details ? ` (${details})` : ""}`;
}

export function resolveLogFilePath(
  configuredPath: string,
  projectRoot = PROJECT_ROOT,
): string {
  const logsDirectory = resolve(projectRoot, "logs");
  const filePath = resolve(projectRoot, configuredPath);
  if (
    dirname(filePath) !== logsDirectory ||
    extname(filePath).toLowerCase() !== ".log"
  ) {
    throw new Error(
      "LOG_FILE_PATH must point to a .log file directly inside the root logs directory",
    );
  }
  return filePath;
}

function createTerminalDestination(
  output: pino.DestinationStream,
  colorize = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR,
): pino.DestinationStream {
  return {
    write(message) {
      const record = JSON.parse(message) as unknown;
      const formatted = formatTerminalLogRecord(record, { colorize });
      if (formatted) output.write(`${formatted}\n`);
    },
  };
}

function reportDestinationError(name: string): void {
  process.stderr.write(`[logging] ${name} destination failed\n`);
  process.exitCode = 1;
}

function observeDestinationErrors(
  destination: pino.DestinationStream,
  name: string,
): void {
  const errorAware = destination as pino.DestinationStream & {
    on?: (event: "error", listener: () => void) => unknown;
  };
  if (typeof errorAware.on === "function") {
    errorAware.on("error", () => reportDestinationError(name));
  }
}

function createFileDestination(filePath: string): pino.DestinationStream {
  const absolutePath = resolveLogFilePath(filePath);
  mkdirSync(dirname(absolutePath), { recursive: true });
  const destination = pino.destination({
    dest: absolutePath,
    sync: false,
  });
  observeDestinationErrors(destination, "JSON file log");
  return destination;
}

export interface LoggerOptions {
  environment?: string;
  level?: string;
  destination?: pino.DestinationStream;
  fileEnabled?: boolean;
  filePath?: string;
  fileDestination?: pino.DestinationStream;
  terminalOutput?: pino.DestinationStream;
  terminalColor?: boolean;
}

export function getLoggerOptions(
  _environment: string,
  level: string,
): pino.LoggerOptions {
  return {
    level,
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: sensitivePaths,
      censor: "[REDACTED]",
    },
    serializers: {
      err: serializeError,
    },
    hooks: {
      logMethod(args, method) {
        const sanitizedArgs = args.map((argument) =>
          typeof argument === "string"
            ? sanitizeErrorText(argument)
            : argument,
        ) as Parameters<typeof method>;
        method.apply(this, sanitizedArgs);
      },
    },
    mixin() {
      const requestId = requestContext.getStore()?.requestId;
      return requestId ? { requestId } : {};
    },
  };
}

export function createLogger(options: LoggerOptions = {}) {
  const environment = options.environment ?? env.NODE_ENV;
  const level = options.level ?? env.LOG_LEVEL;
  const loggerOptions = getLoggerOptions(environment, level);

  if (options.destination) {
    return pino(loggerOptions, options.destination);
  }

  const terminalOutput = options.terminalOutput ?? process.stdout;
  observeDestinationErrors(terminalOutput, "terminal");
  const streams: pino.StreamEntry[] = [
    {
      stream: createTerminalDestination(
        terminalOutput,
        options.terminalColor,
      ),
    },
  ];

  const fileEnabled =
    options.fileEnabled ??
    (environment === "test" ? false : env.LOG_FILE_ENABLED);
  if (fileEnabled) {
    streams.push({
      stream:
        options.fileDestination ??
        createFileDestination(options.filePath ?? env.LOG_FILE_PATH),
    });
    if (options.fileDestination) {
      observeDestinationErrors(options.fileDestination, "JSON file log");
    }
  }

  return pino(loggerOptions, pino.multistream(streams));
}

export const logger = createLogger();
