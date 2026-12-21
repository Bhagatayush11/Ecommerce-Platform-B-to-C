import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  PERMISSIONS,
  PERMISSION_DESCRIPTIONS,
  ROLES,
} from "../../src/common/constants";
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

function getStringField(value: unknown, key: string): string {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Expected an object in the API response");
  }
  const field = (value as Record<string, unknown>)[key];
  if (typeof field !== "string") {
    throw new Error(`Expected response field "${key}" to be a string`);
  }
  return field;
}

async function createSession() {
  const email = `admin-api-${randomUUID()}@example.test`;
  emailAddresses.push(email);
  const response = await request(createApp(getTestPrisma()))
    .post("/api/auth/register")
    .send({
      firstName: "Admin",
      lastName: "API Test",
      email,
      password: "A-strong-test-password-2026",
    });

  if (response.status !== 201) {
    throw new Error(`Could not create API test user: ${response.status}`);
  }
  return {
    id: getStringField(response.body.user, "id"),
    email,
    token: getStringField(response.body, "accessToken"),
  };
}

async function assignRole(userId: string, roleName: string) {
  const role = await getTestPrisma().role.findUnique({
    where: { name: roleName },
    select: { id: true },
  });
  if (!role) throw new Error(`Test role ${roleName} is missing`);
  await getTestPrisma().userRole.deleteMany({ where: { userId } });
  await getTestPrisma().userRole.create({ data: { userId, roleId: role.id } });
}

async function createAdminSession() {
  const admin = await createSession();
  await assignRole(admin.id, ROLES.ADMIN);
  return admin;
}

describe("Admin API", () => {
  beforeAll(async () => {
    await testPrisma?.$connect();
    const prisma = testPrisma;
    if (!prisma) return;

    const adminRole = await prisma.role.upsert({
      where: { name: ROLES.ADMIN },
      update: {},
      create: { name: ROLES.ADMIN, description: "Admin API test role" },
      select: { id: true },
    });
    await prisma.role.upsert({
      where: { name: ROLES.USER },
      update: {},
      create: { name: ROLES.USER, description: "User API test role" },
    });
    const permissionRecords = await Promise.all(
      [
        PERMISSIONS.USERS_READ,
        PERMISSIONS.USERS_CREATE,
        PERMISSIONS.USERS_UPDATE,
        PERMISSIONS.USERS_DELETE,
      ].map((key) =>
        prisma.permission.upsert({
          where: { key },
          update: {},
          create: { key, description: PERMISSION_DESCRIPTIONS[key] },
          select: { id: true },
        }),
      ),
    );
    await prisma.rolePermission.createMany({
      data: permissionRecords.map(({ id }) => ({
        roleId: adminRole.id,
        permissionId: id,
      })),
      skipDuplicates: true,
    });
  });

  afterAll(async () => {
    if (!testPrisma) return;
    await testPrisma.user.deleteMany({
      where: { email: { in: emailAddresses } },
    });
    await testPrisma.$disconnect();
  });

  apiTest("rejects unauthenticated and USER requests", async () => {
    const user = await createSession();
    const app = createApp(getTestPrisma());

    const unauthenticated = await request(app).get("/api/admin/me");
    const forbiddenProfile = await request(app)
      .get("/api/admin/me")
      .set("Authorization", `Bearer ${user.token}`);
    const forbiddenUserList = await request(app)
      .get("/api/admin/users")
      .set("Authorization", `Bearer ${user.token}`);

    expect(unauthenticated.status).toBe(401);
    expect(forbiddenProfile.status).toBe(403);
    expect(forbiddenUserList.status).toBe(403);
  });

  apiTest("gets and updates only the authenticated admin profile", async () => {
    const admin = await createAdminSession();
    const app = createApp(getTestPrisma());
    const headers = { Authorization: `Bearer ${admin.token}` };

    const profile = await request(app).get("/api/admin/me").set(headers);
    expect(profile.status).toBe(200);
    expect(profile.body.id).toBe(admin.id);
    expect(profile.body).not.toHaveProperty("passwordHash");
    expect(profile.body).not.toHaveProperty("accessToken");

    const updated = await request(app)
      .patch("/api/admin/me")
      .set(headers)
      .send({ firstName: "Updated Admin" });
    expect(updated.status).toBe(200);
    expect(updated.body.firstName).toBe("Updated Admin");

    const invalidUpdate = await request(app)
      .patch("/api/admin/me")
      .set(headers)
      .send({ role: ROLES.ADMIN });
    expect(invalidUpdate.status).toBe(400);
  });

  apiTest("lists users and retrieves an individual user", async () => {
    const admin = await createAdminSession();
    const user = await createSession();
    const app = createApp(getTestPrisma());
    const headers = { Authorization: `Bearer ${admin.token}` };

    const userList = await request(app)
      .get(`/api/admin/users?page=1&limit=10&search=${encodeURIComponent(user.email)}`)
      .set(headers);
    expect(userList.status, JSON.stringify(userList.body)).toBe(200);
    expect(userList.body.pagination).toMatchObject({ page: 1, limit: 10 });
    expect(userList.body.data.map((entry: { id: string }) => entry.id)).toContain(
      user.id,
    );

    const userDetails = await request(app)
      .get(`/api/admin/users/${user.id}`)
      .set(headers);
    expect(userDetails.status).toBe(200);
    expect(userDetails.body.id).toBe(user.id);
    expect(userDetails.body).not.toHaveProperty("passwordHash");
  });

  apiTest("validates and updates a user's account status", async () => {
    const admin = await createAdminSession();
    const user = await createSession();
    const app = createApp(getTestPrisma());
    const headers = { Authorization: `Bearer ${admin.token}` };

    const invalidStatus = await request(app)
      .patch(`/api/admin/users/${user.id}/status`)
      .set(headers)
      .send({ status: "DELETED" });
    expect(invalidStatus.status).toBe(400);

    const deactivated = await request(app)
      .patch(`/api/admin/users/${user.id}/status`)
      .set(headers)
      .send({ status: "INACTIVE" });
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.status).toBe("INACTIVE");
  });

  apiTest("creates, updates, and soft-deletes users without exposing credentials", async () => {
    const admin = await createAdminSession();
    const email = `admin-created-${randomUUID()}@example.test`;
    emailAddresses.push(email);
    const app = createApp(getTestPrisma());
    const headers = { Authorization: `Bearer ${admin.token}` };

    const created = await request(app)
      .post("/api/admin/users")
      .set(headers)
      .send({
        firstName: "Managed",
        lastName: "Account",
        email,
        password: "A-strong-test-password-2026",
        role: ROLES.USER,
      });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expect(created.body).not.toHaveProperty("passwordHash");
    expect(created.body.email).toBe(email);

    const updated = await request(app)
      .patch(`/api/admin/users/${created.body.id}`)
      .set(headers)
      .send({ firstName: "Updated", role: ROLES.ADMIN });
    expect(updated.status).toBe(200);
    expect(updated.body.firstName).toBe("Updated");
    expect(updated.body.roles[0].role.name).toBe(ROLES.ADMIN);

    const deleted = await request(app)
      .delete(`/api/admin/users/${created.body.id}`)
      .set(headers);
    expect(deleted.status).toBe(200);
    expect(deleted.body.status).toBe("DELETED");
    expect(deleted.body).not.toHaveProperty("passwordHash");

    const missingDetails = await request(app)
      .get(`/api/admin/users/${created.body.id}`)
      .set(headers);
    expect(missingDetails.status).toBe(404);
  });

  apiTest("prevents admins from changing or deleting their own account role", async () => {
    const admin = await createAdminSession();
    const app = createApp(getTestPrisma());
    const headers = { Authorization: `Bearer ${admin.token}` };

    const roleChange = await request(app)
      .patch(`/api/admin/users/${admin.id}`)
      .set(headers)
      .send({ role: ROLES.USER });
    const statusChange = await request(app)
      .patch(`/api/admin/users/${admin.id}/status`)
      .set(headers)
      .send({ status: "INACTIVE" });
    const deletion = await request(app)
      .delete(`/api/admin/users/${admin.id}`)
      .set(headers);

    expect(roleChange.status).toBe(403);
    expect(statusChange.status).toBe(403);
    expect(deletion.status).toBe(403);
  });
});
