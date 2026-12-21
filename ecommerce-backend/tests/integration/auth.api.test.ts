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

function getRefreshCookie(response: {
  headers: { "set-cookie"?: string[] | string };
}): string {
  const cookies = response.headers["set-cookie"];
  const cookie = (Array.isArray(cookies) ? cookies : [cookies]).find(
    (value) => value?.startsWith("ecommerce_refresh_token="),
  );
  if (!cookie) throw new Error("Expected an HttpOnly refresh-token cookie");
  return cookie.split(";")[0];
}

function getSetCookieHeader(response: {
  headers: { "set-cookie"?: string[] | string };
}): string {
  const cookies = response.headers["set-cookie"];
  return Array.isArray(cookies) ? cookies.join(";") : (cookies ?? "");
}

function getCookieValue(cookie: string): string {
  return cookie.slice(cookie.indexOf("=") + 1);
}

function makeRegistration(
  email: string,
  phone = `+1555${randomUUID().replace(/\D/g, "").slice(0, 7)}`,
) {
  return {
    firstName: "Test",
    lastName: "Test",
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

  apiTest("registers a user and sets an HttpOnly refresh-token cookie", async () => {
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
    expect(response.body).not.toHaveProperty("refreshToken");
    const cookieHeaders = getSetCookieHeader(response);
    expect(getRefreshCookie(response)).toMatch(
      /^ecommerce_refresh_token=[^;]+$/,
    );
    expect(cookieHeaders).toMatch(/HttpOnly/i);
    expect(cookieHeaders).toMatch(/Path=\/api\/auth/i);
    expect(cookieHeaders).toMatch(/SameSite=Lax/i);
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
    const initialCookie = getRefreshCookie(registration);

    const app = createApp(getTestPrisma());
    const refreshed = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", initialCookie)
      .send({});
    const rotatedCookie = getRefreshCookie(refreshed);
    const reused = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", initialCookie)
      .send({});

    expect(refreshed.status).toBe(200);
    expect(refreshed.body).not.toHaveProperty("refreshToken");
    expect(getCookieValue(rotatedCookie)).not.toBe(
      getCookieValue(initialCookie),
    );
    expect(reused.status).toBe(401);
  });

  apiTest("revokes refresh tokens on logout", async () => {
    const email = `auth-logout-${randomUUID()}@example.test`;
    const registration = await register(email);
    const refreshCookie = getRefreshCookie(registration);
    const app = createApp(getTestPrisma());

    const logout = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", refreshCookie)
      .send({});
    const refresh = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", refreshCookie)
      .send({});

    expect(logout.status).toBe(204);
    expect(getSetCookieHeader(logout)).toMatch(/Expires=/i);
    expect(refresh.status).toBe(401);
  });
});