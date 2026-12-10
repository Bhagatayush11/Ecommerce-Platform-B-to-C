import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { testPrisma } from "../setup/test-db";

const apiTest = it.skipIf(!testPrisma);
const emailAddresses: string[] = [];

function getTestPrisma() {
  if (!testPrisma) {
    throw new Error("Set TEST_DATABASE_URL to run API integration tests");
  }
  return testPrisma;
}

function getRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Expected an object in the API response");
  }
  return value as Record<string, unknown>;
}

function getStringField(value: unknown, key: string): string {
  const field = getRecord(value)[key];
  if (typeof field !== "string") {
    throw new Error(`Expected response field "${key}" to be a string`);
  }
  return field;
}

function makeRegistration(
  email: string,
  phone = `+1555${randomUUID().replace(/\D/g, "").slice(0, 7)}`,
) {
  return {
    firstName: "Test",
    lastName: "Customer",
    email,
    phone,
    password: "A-strong-test-password-2026",
  };
}

async function register(email: string, phone?: string) {
  emailAddresses.push(email);
  return request(createApp(getTestPrisma()))
    .post("/api/auth/register")
    .send(makeRegistration(email, phone));
}

describe("Auth API", () => {
  beforeAll(async () => {
    await testPrisma?.$connect();
  });

  afterAll(async () => {
    if (testPrisma) {
      if (emailAddresses.length) {
        await testPrisma.user.deleteMany({
          where: { email: { in: emailAddresses } },
        });
      }
      await testPrisma.$disconnect();
    }
  });

  apiTest("registers a customer and returns a safe user plus tokens", async () => {
    const email = `auth-register-${randomUUID()}@example.test`;
    const response = await register(email);

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      email,
      firstName: "Test",
      status: "ACTIVE",
    });
    expect(response.body.user).not.toHaveProperty("passwordHash");
    expect(getStringField(response.body, "accessToken")).not.toBe("");
    expect(getStringField(response.body, "refreshToken")).not.toBe("");
    expect(response.body).toMatchObject({
      tokenType: "Bearer",
      expiresIn: expect.any(Number),
    });
  });

  apiTest("logs in with email or phone", async () => {
    const email = `auth-login-${randomUUID()}@example.test`;
    const phone = `+1555${randomUUID().replace(/\D/g, "").slice(0, 7)}`;
    const registration = await register(email, phone);
    expect(registration.status).toBe(201);

    const app = createApp(getTestPrisma());
    const emailLogin = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "A-strong-test-password-2026" });
    const phoneLogin = await request(app)
      .post("/api/auth/login")
      .send({ phone, password: "A-strong-test-password-2026" });

    expect(emailLogin.status).toBe(200);
    expect(phoneLogin.status).toBe(200);
    expect(emailLogin.body.user.email).toBe(email);
    expect(phoneLogin.body.user.email).toBe(email);
  });

  apiTest("rejects duplicate registrations and invalid credentials", async () => {
    const email = `auth-duplicate-${randomUUID()}@example.test`;
    const registration = await register(email);
    expect(registration.status).toBe(201);

    const duplicate = await register(
      email,
      `+1666${randomUUID().replace(/\D/g, "").slice(0, 7)}`,
    );
    const invalidLogin = await request(createApp(getTestPrisma()))
      .post("/api/auth/login")
      .send({ email, password: "incorrect-password" });

    expect(duplicate.status).toBe(409);
    expect(invalidLogin.status).toBe(401);
  });

  apiTest("rotates refresh tokens and rejects reuse", async () => {
    const email = `auth-refresh-${randomUUID()}@example.test`;
    const registration = await register(email);
    const initialToken = getStringField(registration.body, "refreshToken");

    const app = createApp(getTestPrisma());
    const refreshed = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: initialToken });
    const reused = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: initialToken });

    expect(refreshed.status).toBe(200);
    expect(getStringField(refreshed.body, "refreshToken")).not.toBe(
      initialToken,
    );
    expect(reused.status).toBe(401);
  });

  apiTest("revokes refresh tokens on logout", async () => {
    const email = `auth-logout-${randomUUID()}@example.test`;
    const registration = await register(email);
    const refreshToken = getStringField(registration.body, "refreshToken");
    const app = createApp(getTestPrisma());

    const logout = await request(app)
      .post("/api/auth/logout")
      .send({ refreshToken });
    const refresh = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken });

    expect(logout.status).toBe(204);
    expect(refresh.status).toBe(401);
  });
});