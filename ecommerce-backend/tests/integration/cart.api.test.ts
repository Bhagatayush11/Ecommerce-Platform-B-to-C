import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Prisma } from "../../generated/prisma";
import { ROLES } from "../../src/common/constants";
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

async function createUserSession() {
  const email = `cart-api-${randomUUID()}@example.test`;
  emailAddresses.push(email);
  const response = await request(createApp(getTestPrisma()))
    .post("/api/auth/register")
    .send({
      firstName: "Cart",
      lastName: "Customer",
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

async function createProduct(options: {
  name?: string;
  price?: string;
  status?: "ACTIVE" | "DRAFT" | "ARCHIVED";
  availableStock?: number;
} = {}) {
  const prisma = getTestPrisma();
  if (!createdCategoryId) {
    const category = await prisma.category.create({
      data: {
        name: `Cart Test Cat ${randomUUID()}`,
        slug: `cart-cat-${randomUUID()}`,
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
      name: options.name ?? "Cart Test Product",
      slug: `cart-prod-${randomUUID()}`,
      sku: `CART-${randomUUID()}`,
      price: new Prisma.Decimal(options.price ?? "150.00"),
      categoryId: createdCategoryId,
      categorySnapshot,
      status: options.status ?? "ACTIVE",
    },
    select: { id: true, name: true },
  });
  createdProductIds.push(product.id);

  if (options.availableStock !== undefined) {
    await prisma.inventory.create({
      data: {
        productId: product.id,
        totalStock: options.availableStock,
        reservedStock: 0,
        availableStock: options.availableStock,
        lowStockThreshold: 5,
      },
    });
  }

  return product;
}

describe("Cart API", () => {
  beforeAll(async () => {
    await testPrisma?.$connect();
    const prisma = testPrisma;
    if (!prisma) return;

    await prisma.role.upsert({
      where: { name: ROLES.USER },
      update: {},
      create: { name: ROLES.USER, description: "User API test role" },
    });
    await prisma.role.upsert({
      where: { name: ROLES.ADMIN },
      update: {},
      create: { name: ROLES.ADMIN, description: "Admin API test role" },
    });
  });

  afterAll(async () => {
    if (!testPrisma) return;
    if (createdProductIds.length > 0) {
      await testPrisma.cartItem.deleteMany({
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

  apiTest("rejects unauthenticated and ADMIN requests", async () => {
    const app = createApp(getTestPrisma());
    const admin = await createUserSession();
    await assignRole(admin.id, ROLES.ADMIN);

    const unauth = await request(app).get("/api/cart");
    expect(unauth.status).toBe(401);

    const adminForbidden = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminForbidden.status).toBe(403);
  });

  apiTest("supports full cart lifecycle and rejects invalid payloads", async () => {
    const app = createApp(getTestPrisma());
    const user = await createUserSession();
    const product = await createProduct({ price: "125.50", availableStock: 10 });
    const draftProduct = await createProduct({ status: "DRAFT" });

    // Empty cart
    const emptyCart = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${user.token}`);
    expect(emptyCart.status).toBe(200);
    expect(emptyCart.body.items).toEqual([]);
    expect(emptyCart.body.totalAmount).toBe("0.00");

    // Reject client-provided price
    const badPrice = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ productId: product.id, quantity: 1, price: "0.01" });
    expect(badPrice.status).toBe(400);

    // Reject inactive product
    const inactive = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ productId: draftProduct.id, quantity: 1 });
    expect(inactive.status).toBe(400);

    // Add item twice -> quantity increments
    const add1 = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ productId: product.id, quantity: 2 });
    expect(add1.status).toBe(200);
    expect(add1.body.data.items).toHaveLength(1);
    expect(add1.body.data.items[0].quantity).toBe(2);

    const add2 = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ productId: product.id, quantity: 3 });
    expect(add2.status).toBe(200);
    expect(add2.body.data.items).toHaveLength(1);
    expect(add2.body.data.items[0].quantity).toBe(5);
    expect(add2.body.data.totalAmount).toBe("627.50");

    // Exceed stock -> 400
    const overStock = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ productId: product.id, quantity: 6 });
    expect(overStock.status).toBe(400);

    // Update quantity
    const updated = await request(app)
      .patch(`/api/cart/items/${product.id}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ quantity: 4 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.totalAmount).toBe("502.00");

    // Remove item
    const removed = await request(app)
      .delete(`/api/cart/items/${product.id}`)
      .set("Authorization", `Bearer ${user.token}`);
    expect(removed.status).toBe(200);
    expect(removed.body.data.items).toHaveLength(0);

    // Clear cart
    const cleared = await request(app)
      .delete("/api/cart")
      .set("Authorization", `Bearer ${user.token}`);
    expect(cleared.status).toBe(200);
  });

  apiTest("isolates carts between different users", async () => {
    const app = createApp(getTestPrisma());
    const userA = await createUserSession();
    const userB = await createUserSession();
    const product = await createProduct({ price: "50.00", availableStock: 20 });

    await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${userA.token}`)
      .send({ productId: product.id, quantity: 2 });

    const cartB = await request(app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${userB.token}`);
    expect(cartB.status).toBe(200);
    expect(cartB.body.items).toHaveLength(0);

    const updateB = await request(app)
      .patch(`/api/cart/items/${product.id}`)
      .set("Authorization", `Bearer ${userB.token}`)
      .send({ quantity: 1 });
    expect(updateB.status).toBe(404);
  });

  apiTest("exposes all Cart endpoints in Swagger /api-docs.json", async () => {
    const response = await request(createApp(getTestPrisma())).get("/api-docs.json");
    expect(response.status).toBe(200);
    expect(response.body.paths).toHaveProperty("/cart");
    expect(response.body.paths).toHaveProperty("/cart/items");
    expect(response.body.paths).toHaveProperty("/cart/items/{productId}");
    expect(response.body.paths["/cart"]).toHaveProperty("get");
    expect(response.body.paths["/cart"]).toHaveProperty("delete");
    expect(response.body.paths["/cart/items"]).toHaveProperty("post");
    expect(response.body.paths["/cart/items/{productId}"]).toHaveProperty("patch");
    expect(response.body.paths["/cart/items/{productId}"]).toHaveProperty("delete");
  });
});
