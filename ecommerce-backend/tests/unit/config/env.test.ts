import { describe, expect, it } from "vitest";
import { envSchema } from "../../../src/config/env";

const testEnvironment = {
  NODE_ENV: "test",
  JWT_ACCESS_SECRET: "a".repeat(32),
};

const developmentEnvironment = {
  NODE_ENV: "development",
  DATABASE_URL: "mysql://app-user:db-password@localhost:3306/store",
  JWT_ACCESS_SECRET: "a".repeat(32),
};

describe("environment configuration", () => {
  it("applies safe defaults and converts numeric settings", () => {
    const defaults = envSchema.parse(testEnvironment);
    expect(defaults.PORT).toBe(3000);
    expect(defaults.REDIS_PORT).toBe(6379);
    expect(defaults.JWT_ACCESS_TTL_SECONDS).toBe(900);
    expect(defaults.REFRESH_TOKEN_TTL_DAYS).toBe(30);
    expect(defaults.LOG_LEVEL).toBe("silent");
    expect(defaults.LOG_FILE_ENABLED).toBe(false);
    expect(defaults.LOG_FILE_PATH).toBe("logs/app.log");
    expect(defaults.ELASTICSEARCH_URL).toBeUndefined();

    const parsed = envSchema.parse({
      ...developmentEnvironment,
      PORT: "4100",
      MYSQL_PORT: "3307",
      REDIS_PORT: "6380",
      MYSQL_ROOT_PASSWORD: "root-password",
      MYSQL_DATABASE: "shop",
      MYSQL_USER: "shop-user",
      MYSQL_PASSWORD: "001234",
      JWT_ACCESS_TTL_SECONDS: "1200",
      REFRESH_TOKEN_TTL_DAYS: "14",
      LOG_LEVEL: "debug",
    });

    expect(parsed.PORT).toBe(4100);
    expect(parsed.MYSQL_PORT).toBe(3307);
    expect(parsed.REDIS_PORT).toBe(6380);
    expect(parsed.MYSQL_PASSWORD).toBe("001234");
    expect(parsed.JWT_ACCESS_TTL_SECONDS).toBe(1200);
    expect(parsed.REFRESH_TOKEN_TTL_DAYS).toBe(14);
    expect(parsed.LOG_LEVEL).toBe("debug");
    expect(parsed.LOG_FILE_ENABLED).toBe(true);
    expect(parsed.LOG_FILE_PATH).toBe("logs/app.log");

    expect(
      envSchema.parse({
        ...developmentEnvironment,
        LOG_FILE_ENABLED: "false",
        LOG_FILE_PATH: "logs/custom.log",
      }),
    ).toMatchObject({
      LOG_FILE_ENABLED: false,
      LOG_FILE_PATH: "logs/custom.log",
    });
  });

  it("requires a MySQL URL outside tests but permits tests without a test database", () => {
    expect(envSchema.safeParse(testEnvironment).success).toBe(true);
    expect(
      envSchema.safeParse({
        NODE_ENV: "development",
        JWT_ACCESS_SECRET: "a".repeat(32),
      }).success,
    ).toBe(false);
    expect(
      envSchema.safeParse({
        ...developmentEnvironment,
        NODE_ENV: "production",
      }).success,
    ).toBe(true);
  });

  it("validates the MySQL Docker initialization group only when used", () => {
    expect(envSchema.safeParse(testEnvironment).success).toBe(true);
    expect(
      envSchema.safeParse({
        ...testEnvironment,
        MYSQL_DATABASE: "shop",
      }).success,
    ).toBe(false);
    expect(
      envSchema.safeParse({
        ...testEnvironment,
        MYSQL_ROOT_PASSWORD: "root-password",
        MYSQL_DATABASE: "shop",
        MYSQL_USER: "shop-user",
        MYSQL_PASSWORD: "shop-password",
      }).success,
    ).toBe(true);
  });

  it("rejects invalid ports, TTLs, secrets, and database URLs without echoing values", () => {
    const invalidResults = [
      envSchema.safeParse({ ...testEnvironment, PORT: "65536" }),
      envSchema.safeParse({ ...testEnvironment, MYSQL_PORT: "0" }),
      envSchema.safeParse({ ...testEnvironment, REDIS_PORT: "1.5" }),
      envSchema.safeParse({ ...testEnvironment, JWT_ACCESS_TTL_SECONDS: "0" }),
      envSchema.safeParse({ ...testEnvironment, REFRESH_TOKEN_TTL_DAYS: "-1" }),
      envSchema.safeParse({
        ...developmentEnvironment,
        DATABASE_URL: "postgres://user:private-db-password@localhost/store",
      }),
      envSchema.safeParse({
        ...testEnvironment,
        JWT_ACCESS_SECRET: "private-short-secret",
      }),
      envSchema.safeParse({
        ...testEnvironment,
        LOG_FILE_ENABLED: "yes",
      }),
      envSchema.safeParse({
        ...testEnvironment,
        LOG_FILE_PATH: "../outside.log",
      }),
    ];

    for (const result of invalidResults) {
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(JSON.stringify(result.error.issues)).not.toContain(
          "private-db-password",
        );
        expect(JSON.stringify(result.error.issues)).not.toContain(
          "private-short-secret",
        );
      }
    }
  });

  it("accepts only isolated test database URLs", () => {
    const validTestUrl = "mysql://test-user:test-password@localhost:3306/store_test";
    expect(
      envSchema.safeParse({
        ...testEnvironment,
        TEST_DATABASE_URL: validTestUrl,
      }).success,
    ).toBe(true);
    expect(
      envSchema.safeParse({
        ...testEnvironment,
        TEST_DATABASE_URL: "mysql://test-user:test-password@localhost:3306/store",
      }).success,
    ).toBe(false);
    expect(
      envSchema.safeParse({
        ...testEnvironment,
        DATABASE_URL: validTestUrl,
        TEST_DATABASE_URL: validTestUrl,
      }).success,
    ).toBe(false);
  });

  it("accepts paired admin bootstrap credentials and normalizes the email", () => {
    const eightCharacterPassword = envSchema.safeParse({
      ...testEnvironment,
      BOOTSTRAP_ADMIN_EMAIL: "admin@example.test",
      BOOTSTRAP_ADMIN_PASSWORD: "12345678",
    });
    expect(eightCharacterPassword.success).toBe(true);

    const parsed = envSchema.parse({
      ...testEnvironment,
      BOOTSTRAP_ADMIN_EMAIL: "  ADMIN@example.test ",
      BOOTSTRAP_ADMIN_PASSWORD: "a-strong-admin-password",
    });

    expect(parsed.BOOTSTRAP_ADMIN_EMAIL).toBe("admin@example.test");
    expect(parsed.BOOTSTRAP_ADMIN_PASSWORD).toBe(
      "a-strong-admin-password",
    );
    expect(
      envSchema.safeParse({
        ...testEnvironment,
        BOOTSTRAP_ADMIN_EMAIL: "admin@example.test",
      }).success,
    ).toBe(false);
    expect(
      envSchema.safeParse({
        ...testEnvironment,
        BOOTSTRAP_ADMIN_EMAIL: "admin@example.test",
        BOOTSTRAP_ADMIN_PASSWORD: "1234567",
      }).success,
    ).toBe(false);
  });

  it("supports password-protected and passwordless Redis URLs", () => {
    expect(envSchema.safeParse(testEnvironment).success).toBe(true);
    expect(
      envSchema.safeParse({
        ...testEnvironment,
        REDIS_URL: "redis://localhost:6379",
      }).success,
    ).toBe(true);
    expect(
      envSchema.safeParse({
        ...testEnvironment,
        REDIS_URL: "redis://:redis-password@localhost:6379",
      }).success,
    ).toBe(true);
    expect(
      envSchema.safeParse({
        ...testEnvironment,
        REDIS_URL: "redis://localhost:6379",
        REDIS_PASSWORD: "redis-password",
      }).success,
    ).toBe(true);
  });

  it("accepts only HTTP or HTTPS Elasticsearch URLs", () => {
    expect(
      envSchema.parse({
        ...testEnvironment,
        ELASTICSEARCH_URL: "http://localhost:9200",
      }).ELASTICSEARCH_URL,
    ).toBe("http://localhost:9200");
    expect(
      envSchema.parse({
        ...testEnvironment,
        ELASTICSEARCH_URL: "https://search.example.test",
      }).ELASTICSEARCH_URL,
    ).toBe("https://search.example.test");
    expect(
      envSchema.safeParse({
        ...testEnvironment,
        ELASTICSEARCH_URL: "ftp://localhost:9200",
      }).success,
    ).toBe(false);
    expect(
      envSchema.safeParse({
        ...testEnvironment,
        ELASTICSEARCH_URL: "not-a-url",
      }).success,
    ).toBe(false);
  });

  it("validates optional Cloudinary credentials and product image limits", () => {
    expect(envSchema.parse(testEnvironment)).toMatchObject({
      PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES: 5 * 1024 * 1024,
      PRODUCT_IMAGE_MAX_FILES_PER_REQUEST: 5,
      PRODUCT_IMAGE_MAX_PER_PRODUCT: 20,
    });

    expect(
      envSchema.safeParse({
        ...testEnvironment,
        CLOUDINARY_CLOUD_NAME: "demo-cloud",
        CLOUDINARY_API_KEY: "123456",
      }).success,
    ).toBe(false);

    expect(
      envSchema.parse({
        ...testEnvironment,
        CLOUDINARY_CLOUD_NAME: "demo-cloud",
        CLOUDINARY_API_KEY: "123456",
        CLOUDINARY_API_SECRET: "demo-secret",
        PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES: "10485760",
        PRODUCT_IMAGE_MAX_FILES_PER_REQUEST: "3",
        PRODUCT_IMAGE_MAX_PER_PRODUCT: "12",
      }),
    ).toMatchObject({
      CLOUDINARY_CLOUD_NAME: "demo-cloud",
      PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES: 10 * 1024 * 1024,
      PRODUCT_IMAGE_MAX_FILES_PER_REQUEST: 3,
      PRODUCT_IMAGE_MAX_PER_PRODUCT: 12,
    });

    expect(
      envSchema.safeParse({
        ...testEnvironment,
        PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES: "22020096",
      }).success,
    ).toBe(false);
  });
});
