import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Prisma } from "../../generated/prisma";
import {
  ORDER_STATUS_CODES,
  ORDER_STATUS_DEFINITIONS,
  PERMISSIONS,
  PERMISSION_DESCRIPTIONS,
  ROLES,
} from "../../src/common/constants";
import { createApp } from "../../src/app";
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
  const email = `orders-api-${randomUUID()}@example.test`;
  emailAddresses.push(email);
  const response = await request(createApp(getTestPrisma()))
    .post("/api/auth/register")
    .send({
      firstName: "Orders",
      lastName: "Test",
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

async function createAddress(token: string) {
  const response = await request(createApp(getTestPrisma()))
    .post("/api/users/addresses")
    .set("Authorization", `Bearer ${token}`)
    .send({
      type: "HOME",
      fullName: "Test Customer",
      phone: "+919876543210",
      addressLine1: "123 Test Street",
      city: "Mumbai",
      state: "Maharashtra",
      country: "India",
      postalCode: "400001",
    });
  if (response.status !== 201) {
    throw new Error(`Could not create test address: ${response.status}`);
  }
  return response.body.id as string;
}

async function createProduct(price: string, availableStock: number) {
  const prisma = getTestPrisma();
  if (!createdCategoryId) {
    const category = await prisma.category.create({
      data: {
        name: `Orders Cat ${randomUUID()}`,
        slug: `orders-cat-${randomUUID()}`,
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
      name: "Orders Test Product",
      slug: `orders-prod-${randomUUID()}`,
      sku: `ORD-P-${randomUUID()}`,
      price: new Prisma.Decimal(price),
      categoryId: createdCategoryId,
      categorySnapshot,
      status: "ACTIVE",
    },
    select: { id: true },
  });
  createdProductIds.push(product.id);

  await prisma.inventory.create({
    data: {
      productId: product.id,
      totalStock: availableStock,
      reservedStock: 0,
      availableStock,
      lowStockThreshold: 2,
    },
  });

  return product;
}

describe("Orders API", () => {
  beforeAll(async () => {
    await testPrisma?.$connect();
    const prisma = testPrisma;
    if (!prisma) return;

    await prisma.role.upsert({
      where: { name: ROLES.USER },
      update: {},
      create: { name: ROLES.USER, description: "User API test role" },
    });
    for (const status of ORDER_STATUS_DEFINITIONS) {
      await prisma.orderStatusLookup.upsert({
        where: { code: status.code },
        update: { label: status.label, isTerminal: status.isTerminal },
        create: {
          code: status.code,
          label: status.label,
          isTerminal: status.isTerminal,
        },
      });
    }
    const adminRole = await prisma.role.upsert({
      where: { name: ROLES.ADMIN },
      update: {},
      create: { name: ROLES.ADMIN, description: "Admin API test role" },
      select: { id: true },
    });
    const keys = [PERMISSIONS.ORDERS_READ, PERMISSIONS.ORDERS_UPDATE];
    const perms = await Promise.all(
      keys.map((key) =>
        prisma.permission.upsert({
          where: { key },
          update: {},
          create: { key, description: PERMISSION_DESCRIPTIONS[key] },
          select: { id: true },
        }),
      ),
    );
    await prisma.rolePermission.createMany({
      data: perms.map(({ id }) => ({ roleId: adminRole.id, permissionId: id })),
      skipDuplicates: true,
    });
  });

  afterAll(async () => {
    if (!testPrisma) return;
    await testPrisma.order.deleteMany({
      where: { user: { email: { in: emailAddresses } } },
    });
    if (createdProductIds.length > 0) {
      await testPrisma.inventoryTransaction.deleteMany({
        where: { productId: { in: createdProductIds } },
      });
      await testPrisma.inventory.deleteMany({
        where: { productId: { in: createdProductIds } },
      });
      await testPrisma.cartItem.deleteMany({
        where: { productId: { in: createdProductIds } },
      });
      await testPrisma.product.deleteMany({
        where: { id: { in: createdProductIds } },
      });
    }
    if (createdCategoryId) {
      await testPrisma.category.deleteMany({ where: { id: createdCategoryId } });
    }
    if (emailAddresses.length > 0) {
      await testPrisma.user.deleteMany({
        where: { email: { in: emailAddresses } },
      });
    }
    await testPrisma.$disconnect();
  });

  apiTest("rejects unauthenticated requests and isolates customer/admin endpoints", async () => {
    const app = createApp(getTestPrisma());
    const user = await createSession();

    expect((await request(app).get("/api/orders")).status).toBe(401);
    expect(
      (
        await request(app)
          .get("/api/admin/orders")
          .set("Authorization", `Bearer ${user.token}`)
      ).status,
    ).toBe(403);
  });

  apiTest("completes checkout, idempotency, ownership isolation, admin status update, and cancellation", async () => {
    const app = createApp(getTestPrisma());
    const customer = await createSession();
    const otherCustomer = await createSession();
    const admin = await createSession();
    await assignRole(admin.id, ROLES.ADMIN);

    const addressId = await createAddress(customer.token);
    const product = await createProduct("250.00", 10);

    // Add to cart
    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ productId: product.id, quantity: 2 });

    // Checkout with idempotency key
    const created = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ shippingAddressId: addressId, idempotencyKey: `idem-${randomUUID()}` });
    expect(created.status).toBe(201);
    expect(created.body.data.totalAmount).toBe("500.00");
    expect(created.body.data.status).toBe(ORDER_STATUS_CODES.PENDING);

    const orderId = created.body.data.id as string;

    // Cart should be cleared
    const cartAfter = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${customer.token}`);
    expect(cartAfter.body.items).toHaveLength(0);

    // Inventory reserved
    const invAfter = await getTestPrisma().inventory.findUnique({
      where: { productId: product.id },
    });
    expect(invAfter?.availableStock).toBe(8);
    expect(invAfter?.reservedStock).toBe(2);

    // Other customer cannot view order or its history
    const otherView = await request(app)
      .get(`/api/orders/${orderId}`)
      .set("Authorization", `Bearer ${otherCustomer.token}`);
    expect(otherView.status).toBe(404);
    const otherHistory = await request(app)
      .get(`/api/orders/${orderId}/history`)
      .set("Authorization", `Bearer ${otherCustomer.token}`);
    expect(otherHistory.status).toBe(404);

    // Admin updates status to CONFIRMED
    const confirmed = await request(app)
      .patch(`/api/admin/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ status: ORDER_STATUS_CODES.CONFIRMED, reason: "Verified" });
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.data.status).toBe(ORDER_STATUS_CODES.CONFIRMED);

    // Customer and Admin can view order status history
    const myHistory = await request(app)
      .get(`/api/orders/${orderId}/history`)
      .set("Authorization", `Bearer ${customer.token}`);
    expect(myHistory.status).toBe(200);
    expect(myHistory.body.data.length).toBeGreaterThanOrEqual(2);

    const adminHistory = await request(app)
      .get(`/api/admin/orders/${orderId}/history`)
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminHistory.status).toBe(200);
    expect(adminHistory.body.data.length).toBeGreaterThanOrEqual(2);

    // Customer cancels order -> inventory released
    const cancelled = await request(app)
      .patch(`/api/orders/${orderId}/cancel`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ reason: "No longer needed" });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe(ORDER_STATUS_CODES.CANCELLED);

    const invAfterCancel = await getTestPrisma().inventory.findUnique({
      where: { productId: product.id },
    });
    expect(invAfterCancel?.availableStock).toBe(10);
    expect(invAfterCancel?.reservedStock).toBe(0);

    // Repeated cancellation rejected
    const repeatCancel = await request(app)
      .patch(`/api/orders/${orderId}/cancel`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({});
    expect(repeatCancel.status).toBe(400);
  });

  apiTest("exposes all Order endpoints in Swagger /api-docs.json", async () => {
    const response = await request(createApp(getTestPrisma())).get("/api-docs.json");
    expect(response.status).toBe(200);
    expect(response.body.paths).toHaveProperty("/orders");
    expect(response.body.paths).toHaveProperty("/orders/{orderId}");
    expect(response.body.paths).toHaveProperty("/orders/{orderId}/history");
    expect(response.body.paths).toHaveProperty("/orders/{orderId}/cancel");
    expect(response.body.paths).toHaveProperty("/admin/orders");
    expect(response.body.paths).toHaveProperty("/admin/orders/{orderId}");
    expect(response.body.paths).toHaveProperty("/admin/orders/{orderId}/history");
    expect(response.body.paths).toHaveProperty("/admin/orders/{orderId}/status");
    expect(response.body.paths).toHaveProperty("/admin/orders/{orderId}/cancel");
  });
});
