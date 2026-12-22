import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  InventoryTransactionType,
  Prisma,
} from "../../generated/prisma";
import {
  PERMISSIONS,
  PERMISSION_DESCRIPTIONS,
  ROLES,
} from "../../src/common/constants";
import { createApp } from "../../src/app";
import { InventoryRepository } from "../../src/modules/inventory/inventory.repository";
import { InventoryService } from "../../src/modules/inventory/inventory.service";
import { testPrisma } from "../setup/test-db";

const apiTest = it.skipIf(!testPrisma);
const emailAddresses: string[] = [];
const createdProductIds: string[] = [];
let createdCategoryId: number | null = null;

function getTestPrisma() {
  if (!testPrisma) {
    throw new Error("Set TEST_DATABASE_URL to run API integration tests");
  }
  return testPrisma;
}

async function createSession() {
  const email = `inventory-api-${randomUUID()}@example.test`;
  emailAddresses.push(email);
  const response = await request(createApp(getTestPrisma()))
    .post("/api/auth/register")
    .send({
      firstName: "Inventory",
      lastName: "API Test",
      email,
      password: "A-strong-test-password-2026",
    });

  if (response.status !== 201) {
    throw new Error(`Could not create API test user: ${response.status}`);
  }
  return {
    id: response.body.user.id as string,
    token: response.body.accessToken as string,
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

async function createProduct(name = "Inventory Test Product") {
  const prisma = getTestPrisma();
  if (!createdCategoryId) {
    const category = await prisma.category.create({
      data: {
        name: `Inventory Test Cat ${randomUUID()}`,
        slug: `inv-cat-${randomUUID()}`,
        isActive: true,
      },
      select: { id: true },
    });
    createdCategoryId = category.id;
  }

  const categorySnapshot = await prisma.category.findUniqueOrThrow({
    where: { id: createdCategoryId },
    select: { name: true, slug: true, isActive: true },
  });
  const product = await prisma.product.create({
    data: {
      name,
      slug: `inv-prod-${randomUUID()}`,
      sku: `INV-${randomUUID()}`,
      price: new Prisma.Decimal("100.00"),
      categoryId: createdCategoryId,
      categorySnapshot,
      status: "ACTIVE",
    },
    select: { id: true, name: true },
  });
  createdProductIds.push(product.id);
  return product;
}

describe("Inventory API", () => {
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

    const permissionKeys = [
      PERMISSIONS.INVENTORY_READ,
      PERMISSIONS.INVENTORY_UPDATE,
      PERMISSIONS.INVENTORY_ADJUST,
      PERMISSIONS.INVENTORY_HISTORY_READ,
    ];
    const permissionRecords = await Promise.all(
      permissionKeys.map((key) =>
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
    if (createdProductIds.length > 0) {
      await testPrisma.inventoryTransaction.deleteMany({
        where: { productId: { in: createdProductIds } },
      });
      await testPrisma.inventory.deleteMany({
        where: { productId: { in: createdProductIds } },
      });
      await testPrisma.product.deleteMany({
        where: { id: { in: createdProductIds } },
      });
    }
    if (createdCategoryId) {
      await testPrisma.category.deleteMany({
        where: { id: createdCategoryId },
      });
    }
    if (emailAddresses.length > 0) {
      await testPrisma.user.deleteMany({
        where: { email: { in: emailAddresses } },
      });
    }
    await testPrisma.$disconnect();
  });

  apiTest("rejects unauthenticated and non-admin requests", async () => {
    const app = createApp(getTestPrisma());
    const user = await createSession();

    const unauth = await request(app).get("/api/inventory");
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .get("/api/inventory")
      .set("Authorization", `Bearer ${user.token}`);
    expect(forbidden.status).toBe(403);
  });

  apiTest("validates input payloads and returns 400 on invalid input", async () => {
    const app = createApp(getTestPrisma());
    const admin = await createAdminSession();
    const product = await createProduct();

    const badAdd = await request(app)
      .post(`/api/inventory/${product.id}/add-stock`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ quantity: -5 });
    expect(badAdd.status).toBe(400);

    const badRemove = await request(app)
      .post(`/api/inventory/${product.id}/remove-stock`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ quantity: 5 });
    expect(badRemove.status).toBe(400);

    const badAdjust = await request(app)
      .post(`/api/inventory/${product.id}/adjust-stock`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ adjustment: 0, reason: "No change" });
    expect(badAdjust.status).toBe(400);
  });

  apiTest("returns 404 for missing product and missing inventory", async () => {
    const app = createApp(getTestPrisma());
    const admin = await createAdminSession();
    const product = await createProduct();

    const missingProduct = await request(app)
      .post("/api/inventory/non-existent-product/add-stock")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ quantity: 5 });
    expect(missingProduct.status).toBe(404);

    const missingInventory = await request(app)
      .get(`/api/inventory/${product.id}`)
      .set("Authorization", `Bearer ${admin.token}`);
    expect(missingInventory.status).toBe(404);
  });

  apiTest("supports add, remove, adjust, history, low-stock, and prevents negative stock", async () => {
    const app = createApp(getTestPrisma());
    const admin = await createAdminSession();
    const product = await createProduct("Gadget Pro");

    const add = await request(app)
      .post(`/api/inventory/${product.id}/add-stock`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ quantity: 50, reason: "Initial stock", lowStockThreshold: 15 });
    expect(add.status).toBe(200);
    expect(add.body.data.availableStock).toBe(50);

    const remove = await request(app)
      .post(`/api/inventory/${product.id}/remove-stock`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ quantity: 10, reason: "Damaged batch" });
    expect(remove.status).toBe(200);
    expect(remove.body.data.availableStock).toBe(40);

    const tooMuchRemove = await request(app)
      .post(`/api/inventory/${product.id}/remove-stock`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ quantity: 100, reason: "Over remove" });
    expect(tooMuchRemove.status).toBe(400);

    const adjust = await request(app)
      .post(`/api/inventory/${product.id}/adjust-stock`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ adjustment: -30, reason: "Stock recount" });
    expect(adjust.status).toBe(200);
    expect(adjust.body.data.availableStock).toBe(10);
    expect(adjust.body.data.stockStatus).toBe("LOW_STOCK");

    const lowStock = await request(app)
      .get("/api/inventory/low-stock")
      .query({ search: "Gadget" })
      .set("Authorization", `Bearer ${admin.token}`);
    expect(lowStock.status).toBe(200);
    expect(
      lowStock.body.data.some((item: { productId: string }) => item.productId === product.id),
    ).toBe(true);

    const history = await request(app)
      .get(`/api/inventory/${product.id}/history`)
      .query({ type: InventoryTransactionType.STOCK_ADJUSTED })
      .set("Authorization", `Bearer ${admin.token}`);
    expect(history.status).toBe(200);
    expect(history.body.data).toHaveLength(1);
    expect(history.body.data[0].previousStock).toBe(40);
    expect(history.body.data[0].newStock).toBe(10);
  });

  apiTest("prevents overselling under concurrent reservation attempts", async () => {
    const prisma = getTestPrisma();
    const admin = await createAdminSession();
    const product = await createProduct("Concurrent Item");
    const service = new InventoryService(new InventoryRepository(prisma));

    await service.addStock(product.id, { quantity: 10 }, admin.id);

    const results = await Promise.allSettled([
      service.reserveStock(product.id, 7, "order-a"),
      service.reserveStock(product.id, 7, "order-b"),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const updated = await service.getByProductId(product.id);
    expect(updated.availableStock).toBe(3);
    expect(updated.reservedStock).toBe(7);

    const released = await service.releaseReservedStock(product.id, 7, "order-a");
    expect(released.availableStock).toBe(10);
    expect(released.reservedStock).toBe(0);
  });
});
