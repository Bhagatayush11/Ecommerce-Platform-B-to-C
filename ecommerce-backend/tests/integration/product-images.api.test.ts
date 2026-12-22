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

describe("Product Images API", () => {
  let categoryId: number | undefined;
  let productId: string | undefined;

  it("registers image mutation routes behind authentication", async () => {
    const response = await request(createApp()).post(
      "/api/products/test-product/images",
    );

    expect(response.status).toBe(401);
  });

  beforeAll(async () => {
    const prisma = testPrisma;
    await prisma?.$connect();
    if (!prisma) return;

    const adminRole = await prisma.role.upsert({
      where: { name: ROLES.ADMIN },
      update: {},
      create: { name: ROLES.ADMIN, description: "Product image API test role" },
      select: { id: true },
    });
    const permissionRecords = await Promise.all(
      [
        PERMISSIONS.PRODUCTS_READ,
        PERMISSIONS.PRODUCTS_UPDATE,
        PERMISSIONS.PRODUCTS_DELETE,
      ].map((key) =>
        prisma.permission.upsert({
          where: { key },
          update: {},
          create: {
            key,
            description: PERMISSION_DESCRIPTIONS[key],
          },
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

    const category = await prisma.category.create({
      data: {
        name: "Product Image API Test",
        slug: `product-image-api-${randomUUID()}`,
      },
      select: { id: true, name: true, slug: true, isActive: true },
    });
    categoryId = category.id;
    const product = await prisma.product.create({
      data: {
        name: "Product Image API Test",
        slug: `product-image-api-${randomUUID()}`,
        sku: `IMAGE-API-${randomUUID()}`,
        price: "10.00",
        categoryId: category.id,
        categorySnapshot: {
          name: category.name,
          slug: category.slug,
          isActive: category.isActive,
        },
        status: "ACTIVE",
      },
      select: { id: true },
    });
    productId = product.id;

    await prisma.productImage.createMany({
      data: [
        {
          productId: product.id,
          imageUrl: "https://res.cloudinary.com/test/image/upload/front.jpg",
          publicId: `product-image-api/${randomUUID()}`,
          altText: "Front",
          isPrimary: true,
          position: 0,
        },
        {
          productId: product.id,
          imageUrl: "https://res.cloudinary.com/test/image/upload/side.jpg",
          publicId: `product-image-api/${randomUUID()}`,
          altText: "Side",
          position: 1,
        },
      ],
    });
  });

  afterAll(async () => {
    if (!testPrisma) return;
    if (productId) {
      await testPrisma.product.deleteMany({ where: { id: productId } });
    }
    if (categoryId) {
      await testPrisma.category.deleteMany({ where: { id: categoryId } });
    }
    if (emailAddresses.length) {
      await testPrisma.user.deleteMany({
        where: { email: { in: emailAddresses } },
      });
    }
    await testPrisma.$disconnect();
  });

  async function createAdminSession() {
    const prisma = getTestPrisma();
    const email = `product-image-api-${randomUUID()}@example.test`;
    emailAddresses.push(email);
    const response = await request(createApp(prisma))
      .post("/api/auth/register")
      .send({
        firstName: "Product",
        lastName: "Image Test",
        email,
        phone: `+1555${randomUUID().replace(/\D/g, "").slice(0, 7)}`,
        password: "A-strong-test-password-2026",
      });

    if (response.status !== 201) {
      throw new Error(`Could not create API test user: ${response.status}`);
    }

    const userId = getStringField(response.body.user, "id");
    const adminRole = await prisma.role.findUniqueOrThrow({
      where: { name: ROLES.ADMIN },
      select: { id: true },
    });
    await prisma.userRole.deleteMany({ where: { userId } });
    await prisma.userRole.create({
      data: { userId, roleId: adminRole.id },
    });

    return getStringField(response.body, "accessToken");
  }

  apiTest("serves ordered product images and product image summaries", async () => {
    const prisma = getTestPrisma();
    const product = await prisma.product.findUniqueOrThrow({
      where: { id: productId },
      select: { slug: true },
    });
    const app = createApp(prisma);

    const images = await request(app).get(`/api/products/${productId}/images`);
    const productDetails = await request(app).get(
      `/api/products/slug/${product.slug}`,
    );

    expect(images.status).toBe(200);
    expect(images.body.data).toHaveLength(2);
    expect(images.body.data.map((image: { position: number }) => image.position))
      .toEqual([0, 1]);
    expect(productDetails.status).toBe(200);
    expect(productDetails.body.primaryImage.isPrimary).toBe(true);
    expect(productDetails.body.images).toHaveLength(2);
  });

  apiTest("requires product permissions to mutate image metadata", async () => {
    const prisma = getTestPrisma();
    const images = await prisma.productImage.findMany({
      where: { productId },
      orderBy: { position: "asc" },
      select: { id: true },
    });
    const token = await createAdminSession();
    const app = createApp(prisma);

    const update = await request(app)
      .patch(`/api/product-images/${images[1].id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ altText: "Side detail" });
    const setPrimary = await request(app)
      .patch(`/api/products/${productId}/images/${images[1].id}/primary`)
      .set("Authorization", `Bearer ${token}`);
    const reorder = await request(app)
      .patch(`/api/products/${productId}/images/reorder`)
      .set("Authorization", `Bearer ${token}`)
      .send({ imageIds: [images[1].id, images[0].id] });
    const invalidUpload = await request(app)
      .post(`/api/products/${productId}/images`)
      .set("Authorization", `Bearer ${token}`)
      .attach("images", Buffer.from("not an image"), {
        filename: "invalid.jpg",
        contentType: "image/jpeg",
      });
    const unauthorizedUpdate = await request(app)
      .patch(`/api/product-images/${images[0].id}`)
      .send({ altText: "Unauthorized" });

    expect(update.status).toBe(200);
    expect(update.body.altText).toBe("Side detail");
    expect(setPrimary.status).toBe(200);
    expect(setPrimary.body.isPrimary).toBe(true);
    expect(reorder.status).toBe(200);
    expect(reorder.body.data.map((image: { id: string }) => image.id)).toEqual([
      images[1].id,
      images[0].id,
    ]);
    expect(invalidUpload.status).toBe(400);
    expect(unauthorizedUpdate.status).toBe(401);
  });
});
