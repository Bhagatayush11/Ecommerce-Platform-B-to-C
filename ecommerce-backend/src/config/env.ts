import { config } from "dotenv";
import { z } from "zod";
import { APP_CONSTANTS, PAYMENT_CONSTANTS, VERIFICATION_POLICIES } from "../common/constants";

config();

const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalText = z.preprocess(
  blankToUndefined,
  z.string().trim().min(1, "must not be empty").optional(),
);

const optionalPassword = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().min(1, "must not be empty").optional(),
);

const optionalBoolean = z.preprocess(
  blankToUndefined,
  z.enum(["true", "false"]).transform((value) => value === "true").optional(),
);

const optionalLogFilePath = z.preprocess(
  blankToUndefined,
  z.string().trim().min(1).max(255).optional(),
);

const optionalAdminEmail = z.preprocess(
  blankToUndefined,
  z.string().trim().email("must be a valid email address").toLowerCase().optional(),
);

const optionalAdminPassword = z.preprocess(
  blankToUndefined,
  z.string().min(8, "must be at least 8 characters").optional(),
);

const optionalPort = z.preprocess(
  (value) => {
    const normalized = blankToUndefined(value);
    return typeof normalized === "string" ? Number(normalized) : normalized;
  },
  z
    .number()
    .int()
    .min(APP_CONSTANTS.MIN_PORT)
    .max(APP_CONSTANTS.MAX_PORT)
    .optional(),
);

function defaultedPort(defaultValue: number) {
  return optionalPort.transform((value) => value ?? defaultValue);
}

function defaultedPositiveInteger(defaultValue: number) {
  return z
    .preprocess(
      (value) => {
        const normalized = blankToUndefined(value);
        return typeof normalized === "string"
          ? Number(normalized)
          : normalized;
      },
      z.number().int().positive().optional(),
    )
    .transform((value) => value ?? defaultValue);
}

function defaultedBoundedPositiveInteger(
  defaultValue: number,
  maximum: number,
) {
  return z
    .preprocess(
      (value) => {
        const normalized = blankToUndefined(value);
        return typeof normalized === "string"
          ? Number(normalized)
          : normalized;
      },
      z.number().int().positive().max(maximum).optional(),
    )
    .transform((value) => value ?? defaultValue);
}

function isValidMySqlUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const database = decodeURIComponent(url.pathname).replace(/^\/+/, "");
    return url.protocol === "mysql:" && Boolean(url.hostname && url.username && database);
  } catch {
    return false;
  }
}

const optionalMySqlUrl = z.preprocess(
  blankToUndefined,
  z
    .string()
    .url("must be a valid MySQL connection URL")
    .refine(isValidMySqlUrl, "must be a valid MySQL connection URL")
    .optional(),
);

const optionalRedisUrl = z.preprocess(
  blankToUndefined,
  z
    .string()
    .url("must be a valid Redis connection URL")
    .refine((value) => {
      try {
        const url = new URL(value);
        return (
          (url.protocol === "redis:" || url.protocol === "rediss:") &&
          Boolean(url.hostname)
        );
      } catch {
        return false;
      }
    }, "must use redis:// or rediss:// and include a host")
    .optional(),
);

const optionalElasticsearchUrl = z.preprocess(
  blankToUndefined,
  z
    .string()
    .url("must be a valid Elasticsearch connection URL")
    .refine((value) => {
      try {
        const url = new URL(value);
        return (
          (url.protocol === "http:" || url.protocol === "https:") &&
          Boolean(url.hostname)
        );
      } catch {
        return false;
      }
    }, "must use http:// or https:// and include a host")
    .optional(),
);

function databaseIdentity(value: string): string {
  const url = new URL(value);
  const database = decodeURIComponent(url.pathname).replace(/^\/+/, "");
  const port = url.port || "3306";
  return `${url.hostname.toLowerCase()}:${port}/${database}`;
}

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .optional(),
    LOG_FILE_ENABLED: optionalBoolean,
    LOG_FILE_PATH: optionalLogFilePath,
    PORT: defaultedPort(3000),

    MYSQL_ROOT_PASSWORD: optionalPassword,
    MYSQL_DATABASE: optionalText,
    MYSQL_USER: optionalText,
    MYSQL_PASSWORD: optionalPassword,
    MYSQL_PORT: optionalPort,

    REDIS_PASSWORD: optionalPassword,
    REDIS_PORT: defaultedPort(6379),

    DATABASE_URL: optionalMySqlUrl,
    REDIS_URL: optionalRedisUrl,
    ELASTICSEARCH_URL: optionalElasticsearchUrl,
    CLOUDINARY_CLOUD_NAME: optionalText,
    CLOUDINARY_API_KEY: optionalText,
    CLOUDINARY_API_SECRET: optionalPassword,

    RAZORPAY_KEY_ID: optionalText,
    RAZORPAY_KEY_SECRET: optionalPassword,
    RAZORPAY_WEBHOOK_SECRET: optionalPassword,

    STRIPE_SECRET_KEY: optionalPassword,
    STRIPE_WEBHOOK_SECRET: optionalPassword,
    STRIPE_PUBLISHABLE_KEY: optionalText,

    PAYPAL_CLIENT_ID: optionalText,
    PAYPAL_CLIENT_SECRET: optionalPassword,
    PAYPAL_WEBHOOK_ID: optionalText,
    PAYPAL_MODE: z.preprocess(
      blankToUndefined,
      z.enum(["sandbox", "live"]).default("sandbox"),
    ),

    PAYMENT_STALE_PENDING_MINUTES: defaultedBoundedPositiveInteger(
      PAYMENT_CONSTANTS.DEFAULT_STALE_PENDING_MINUTES,
      1440,
    ),
    PAYMENT_RECONCILIATION_MAX_RETRIES: defaultedBoundedPositiveInteger(
      PAYMENT_CONSTANTS.DEFAULT_RECONCILIATION_MAX_RETRIES,
      20,
    ),
    PAYMENT_RECONCILIATION_BATCH_SIZE: defaultedBoundedPositiveInteger(
      PAYMENT_CONSTANTS.DEFAULT_RECONCILIATION_BATCH_SIZE,
      PAYMENT_CONSTANTS.MAX_RECONCILIATION_BATCH_SIZE,
    ),
    PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES: defaultedBoundedPositiveInteger(
      5 * 1024 * 1024,
      20 * 1024 * 1024,
    ),
    PRODUCT_IMAGE_MAX_FILES_PER_REQUEST: defaultedBoundedPositiveInteger(
      5,
      10,
    ),
    PRODUCT_IMAGE_MAX_PER_PRODUCT: defaultedBoundedPositiveInteger(20, 100),

    JWT_ACCESS_SECRET: z
      .string()
      .min(32, "must be at least 32 characters"),
    JWT_ACCESS_TTL_SECONDS: defaultedPositiveInteger(900),
    REFRESH_TOKEN_TTL_DAYS: defaultedPositiveInteger(30),

    APP_NAME: optionalText.transform(
      (value) => value ?? APP_CONSTANTS.DEFAULT_APP_NAME,
    ),
    DEFAULT_PHONE_COUNTRY_CODE: optionalText.transform(
      (value) => value ?? APP_CONSTANTS.DEFAULT_PHONE_COUNTRY_CODE,
    ),

    // OTP & Verification Configuration
    OTP_LENGTH: defaultedBoundedPositiveInteger(
      APP_CONSTANTS.OTP_DEFAULT_LENGTH,
      APP_CONSTANTS.OTP_MAX_LENGTH,
    ),
    OTP_EXPIRY_SECONDS: defaultedBoundedPositiveInteger(
      APP_CONSTANTS.OTP_DEFAULT_EXPIRY_SECONDS,
      3600,
    ),
    OTP_MAX_ATTEMPTS: defaultedBoundedPositiveInteger(
      APP_CONSTANTS.OTP_DEFAULT_MAX_ATTEMPTS,
      20,
    ),
    OTP_RESEND_COOLDOWN_SECONDS: defaultedBoundedPositiveInteger(
      APP_CONSTANTS.OTP_DEFAULT_RESEND_COOLDOWN_SECONDS,
      600,
    ),
    OTP_RATE_LIMIT_MAX_REQUESTS: defaultedBoundedPositiveInteger(
      APP_CONSTANTS.OTP_DEFAULT_RATE_LIMIT_MAX_REQUESTS,
      100,
    ),
    OTP_RATE_LIMIT_WINDOW_SECONDS: defaultedBoundedPositiveInteger(
      APP_CONSTANTS.OTP_DEFAULT_RATE_LIMIT_WINDOW_SECONDS,
      86400,
    ),
    OTP_IP_RATE_LIMIT_MAX_REQUESTS: defaultedBoundedPositiveInteger(
      APP_CONSTANTS.OTP_DEFAULT_IP_RATE_LIMIT_MAX_REQUESTS,
      500,
    ),
    OTP_HMAC_SECRET: optionalPassword,

    // Configurable verification enforcement policy for sensitive actions
    CHECKOUT_VERIFICATION_POLICY: z.preprocess(
      blankToUndefined,
      z.enum(VERIFICATION_POLICIES).default("NONE"),
    ),
    PAYMENT_VERIFICATION_POLICY: z.preprocess(
      blankToUndefined,
      z.enum(VERIFICATION_POLICIES).default("NONE"),
    ),

    // SMTP Email Provider Configuration
    SMTP_HOST: optionalText,
    SMTP_PORT: optionalPort,
    SMTP_SECURE: optionalBoolean,
    SMTP_USER: optionalText,
    SMTP_PASS: optionalPassword,
    SMTP_FROM: optionalText,

    // SMS Provider Configuration (adapter-based; Twilio implemented)
    SMS_PROVIDER: z.preprocess(
      blankToUndefined,
      z.enum(["twilio"]).default("twilio"),
    ),
    TWILIO_ACCOUNT_SID: optionalText,
    TWILIO_AUTH_TOKEN: optionalPassword,
    TWILIO_FROM_NUMBER: optionalText,

    TEST_DATABASE_URL: optionalMySqlUrl,
    BOOTSTRAP_ADMIN_EMAIL: optionalAdminEmail,
    BOOTSTRAP_ADMIN_PASSWORD: optionalAdminPassword,
  })
  .superRefine((data, context) => {
    const cloudinaryCredentialCount = [
      data.CLOUDINARY_CLOUD_NAME,
      data.CLOUDINARY_API_KEY,
      data.CLOUDINARY_API_SECRET,
    ].filter(Boolean).length;
    if (
      cloudinaryCredentialCount !== 0 &&
      cloudinaryCredentialCount !== 3
    ) {
      context.addIssue({
        code: "custom",
        path: ["CLOUDINARY_CLOUD_NAME"],
        message:
          "CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET must be configured together",
      });
    }

    const razorpayCount = [
      data.RAZORPAY_KEY_ID,
      data.RAZORPAY_KEY_SECRET,
      data.RAZORPAY_WEBHOOK_SECRET,
    ].filter(Boolean).length;
    if (razorpayCount !== 0 && razorpayCount !== 3) {
      context.addIssue({
        code: "custom",
        path: ["RAZORPAY_KEY_ID"],
        message:
          "RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET must be configured together",
      });
    }

    const stripeCount = [
      data.STRIPE_SECRET_KEY,
      data.STRIPE_WEBHOOK_SECRET,
    ].filter(Boolean).length;
    if (stripeCount !== 0 && stripeCount !== 2) {
      context.addIssue({
        code: "custom",
        path: ["STRIPE_SECRET_KEY"],
        message:
          "STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET must be configured together",
      });
    }

    const paypalCount = [
      data.PAYPAL_CLIENT_ID,
      data.PAYPAL_CLIENT_SECRET,
      data.PAYPAL_WEBHOOK_ID,
    ].filter(Boolean).length;
    if (paypalCount !== 0 && paypalCount !== 3) {
      context.addIssue({
        code: "custom",
        path: ["PAYPAL_CLIENT_ID"],
        message:
          "PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, and PAYPAL_WEBHOOK_ID must be configured together",
      });
    }

    const smtpAuthCount = [data.SMTP_USER, data.SMTP_PASS].filter(Boolean).length;
    if (smtpAuthCount === 1) {
      context.addIssue({
        code: "custom",
        path: [data.SMTP_USER ? "SMTP_PASS" : "SMTP_USER"],
        message: "SMTP_USER and SMTP_PASS must be configured together",
      });
    }
    if ((data.SMTP_HOST || data.SMTP_FROM) && !(data.SMTP_HOST && data.SMTP_FROM)) {
      context.addIssue({
        code: "custom",
        path: [data.SMTP_HOST ? "SMTP_FROM" : "SMTP_HOST"],
        message: "SMTP_HOST and SMTP_FROM must be configured together",
      });
    }

    const twilioCount = [
      data.TWILIO_ACCOUNT_SID,
      data.TWILIO_AUTH_TOKEN,
      data.TWILIO_FROM_NUMBER,
    ].filter(Boolean).length;
    if (twilioCount !== 0 && twilioCount !== 3) {
      context.addIssue({
        code: "custom",
        path: ["TWILIO_ACCOUNT_SID"],
        message:
          "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER must be configured together",
      });
    }

    if (data.OTP_LENGTH < APP_CONSTANTS.OTP_MIN_LENGTH) {
      context.addIssue({
        code: "custom",
        path: ["OTP_LENGTH"],
        message: `must be at least ${APP_CONSTANTS.OTP_MIN_LENGTH}`,
      });
    }

    if (data.OTP_HMAC_SECRET && data.OTP_HMAC_SECRET.length < 32) {
      context.addIssue({
        code: "custom",
        path: ["OTP_HMAC_SECRET"],
        message: "must be at least 32 characters",
      });
    }

    if (
      data.LOG_FILE_PATH &&
      !/^logs[\\/][^\\/]+\.log$/i.test(data.LOG_FILE_PATH)
    ) {
      context.addIssue({
        code: "custom",
        path: ["LOG_FILE_PATH"],
        message: "must be a .log file directly inside the root logs directory",
      });
    }

    if (
      Boolean(data.BOOTSTRAP_ADMIN_EMAIL) !==
      Boolean(data.BOOTSTRAP_ADMIN_PASSWORD)
    ) {
      context.addIssue({
        code: "custom",
        path: [
          data.BOOTSTRAP_ADMIN_EMAIL
            ? "BOOTSTRAP_ADMIN_PASSWORD"
            : "BOOTSTRAP_ADMIN_EMAIL",
        ],
        message: "must be configured together for admin bootstrap",
      });
    }

    if (data.NODE_ENV !== "test" && !data.DATABASE_URL) {
      context.addIssue({
        code: "custom",
        path: ["DATABASE_URL"],
        message: "is required outside the test environment",
      });
    }

    if (data.MYSQL_DATABASE || data.MYSQL_USER) {
      for (const key of [
        "MYSQL_ROOT_PASSWORD",
        "MYSQL_DATABASE",
        "MYSQL_USER",
        "MYSQL_PASSWORD",
      ] as const) {
        if (!data[key]) {
          context.addIssue({
            code: "custom",
            path: [key],
            message:
              "is required when initializing a MySQL Docker database",
          });
        }
      }
    }

    if (
      data.TEST_DATABASE_URL &&
      isValidMySqlUrl(data.TEST_DATABASE_URL)
    ) {
      const testDatabase = new URL(data.TEST_DATABASE_URL);
      const database = decodeURIComponent(testDatabase.pathname)
        .replace(/^\/+/, "")
        .toLowerCase();
      if (!database.endsWith("_test") && !database.endsWith("-test")) {
        context.addIssue({
          code: "custom",
          path: ["TEST_DATABASE_URL"],
          message: "must target a database ending in _test or -test",
        });
      }
      if (
        data.DATABASE_URL &&
        isValidMySqlUrl(data.DATABASE_URL) &&
        databaseIdentity(data.TEST_DATABASE_URL) ===
          databaseIdentity(data.DATABASE_URL)
      ) {
        context.addIssue({
          code: "custom",
          path: ["TEST_DATABASE_URL"],
          message: "must not point to the main DATABASE_URL database",
        });
      }
    }
  })
  .transform((data) => ({
    ...data,
    LOG_LEVEL:
      data.LOG_LEVEL ?? (data.NODE_ENV === "test" ? "silent" : "info"),
    LOG_FILE_ENABLED: data.LOG_FILE_ENABLED ?? data.NODE_ENV !== "test",
    LOG_FILE_PATH: data.LOG_FILE_PATH ?? "logs/app.log",
  }));

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const issues = parsedEnv.error.issues
    .map((issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

export const env = parsedEnv.data;
