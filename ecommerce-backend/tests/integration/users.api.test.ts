import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AddressType } from "../../generated/prisma";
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

function addressInput(isDefault = false) {
  return {
    type: AddressType.HOME,
    fullName: "Test User",
    phone: "+15551234567",
    addressLine1: "123 Example Street",
    city: "Example City",
    state: "Example State",
    country: "India",
    postalCode: "12345",
    isDefault,
  };
}

async function createSession() {
  const email = `users-${randomUUID()}@example.test`;
  emailAddresses.push(email);
  const response = await request(createApp(getTestPrisma()))
    .post("/api/auth/register")
    .send({
      firstName: "Test",
      lastName: "Test",
      email,
      password: "A-strong-test-password-2026",
    });

  if (response.status !== 201) {
    throw new Error(`Could not create API test user: ${response.status}`);
  }

  return {
    app: createApp(getTestPrisma()),
    userId: getStringField(response.body.user, "id"),
    token: getStringField(response.body, "accessToken"),
  };
}

describe("Users API", () => {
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

  apiTest("requires authentication and returns the signed-in profile", async () => {
    const session = await createSession();
    const unauthenticated = await request(session.app).get("/api/users/me");
    const profile = await request(session.app)
      .get("/api/users/me")
      .set("Authorization", `Bearer ${session.token}`);

    expect(unauthenticated.status).toBe(401);
    expect(profile.status).toBe(200);
    expect(profile.body.id).toBe(session.userId);
    expect(profile.body).not.toHaveProperty("passwordHash");
  });

  apiTest("uses the authenticated owner and protects other users' addresses", async () => {
    const owner = await createSession();
    const other = await createSession();
    const createdWithOwnerId = await request(owner.app)
      .post("/api/users/addresses")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ ...addressInput(true), userId: other.userId });

    expect(createdWithOwnerId.status).toBe(400);

    const addressResponse = await request(owner.app)
      .post("/api/users/addresses")
      .set("Authorization", `Bearer ${owner.token}`)
      .send(addressInput(true));

    expect(addressResponse.status).toBe(201);
    const addressId = getStringField(addressResponse.body, "id");
    expect(addressResponse.body.isDefault).toBe(true);

    const forbiddenRead = await request(other.app)
      .get(`/api/users/addresses/${addressId}`)
      .set("Authorization", `Bearer ${other.token}`);
    const forbiddenUpdate = await request(other.app)
      .patch(`/api/users/addresses/${addressId}`)
      .set("Authorization", `Bearer ${other.token}`)
      .send({ city: "Changed City" });
    const forbiddenDelete = await request(other.app)
      .delete(`/api/users/addresses/${addressId}`)
      .set("Authorization", `Bearer ${other.token}`);

    expect(forbiddenRead.status).toBe(404);
    expect(forbiddenUpdate.status).toBe(404);
    expect(forbiddenDelete.status).toBe(404);
  });

  apiTest("keeps a single default address per user", async () => {
    const session = await createSession();
    const headers = { Authorization: `Bearer ${session.token}` };
    const first = await request(session.app)
      .post("/api/users/addresses")
      .set(headers)
      .send(addressInput(true));
    const second = await request(session.app)
      .post("/api/users/addresses")
      .set(headers)
      .send({ ...addressInput(true), addressLine1: "456 Second Street" });

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);

    const response = await request(session.app)
      .get("/api/users/addresses")
      .set(headers);
    const addresses: unknown = response.body;
    if (!Array.isArray(addresses)) {
      throw new Error("Expected an address list");
    }

    expect(response.status).toBe(200);
    expect(
      addresses.filter(
        (address) => getRecord(address).isDefault === true,
      ),
    ).toHaveLength(1);
  });

  apiTest("supports address CRUD through the /me compatibility routes", async () => {
    const session = await createSession();
    const headers = { Authorization: `Bearer ${session.token}` };
    const created = await request(session.app)
      .post("/api/users/me/addresses")
      .set(headers)
      .send(addressInput());

    expect(created.status).toBe(201);
    const addressId = getStringField(created.body, "id");

    const listed = await request(session.app)
      .get("/api/users/me/addresses")
      .set(headers);
    expect(listed.status).toBe(200);
    expect(
      listed.body.map((address: unknown) => getStringField(address, "id")),
    ).toContain(addressId);

    const fetched = await request(session.app)
      .get(`/api/users/me/addresses/${addressId}`)
      .set(headers);
    expect(fetched.status).toBe(200);
    expect(getStringField(fetched.body, "id")).toBe(addressId);

    const updated = await request(session.app)
      .patch(`/api/users/me/addresses/${addressId}`)
      .set(headers)
      .send({ city: "Updated City" });
    expect(updated.status).toBe(200);
    expect(updated.body.city).toBe("Updated City");

    const deleted = await request(session.app)
      .delete(`/api/users/me/addresses/${addressId}`)
      .set(headers);
    expect(deleted.status).toBe(200);
    expect(deleted.body).toEqual({
      success: true,
      message: "Address deleted successfully",
      data: null,
    });
  });

  apiTest("returns 401 unauthenticated and 404 for a missing address delete", async () => {
    const session = await createSession();
    const path = "/api/users/addresses/missing-address-id";
    const unauthenticated = await request(session.app).delete(path);
    const missing = await request(session.app)
      .delete(path)
      .set("Authorization", `Bearer ${session.token}`);

    expect(unauthenticated.status).toBe(401);
    expect(missing.status).toBe(404);
  });
});
