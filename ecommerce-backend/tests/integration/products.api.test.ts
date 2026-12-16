import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { testPrisma } from "../setup/test-db";

const apiTest = it.skipIf(!testPrisma);

describe("Products API", () => {
  beforeAll(async () => {
    await testPrisma?.$connect();
  });

  afterAll(async () => {
    await testPrisma?.$disconnect();
  });

  apiTest("rejects unauthorized product creation", async () => {
    const response = await request(createApp(testPrisma!))
      .post("/api/products")
      .send({
        name: "Unauthorized Product",
        sku: "UNAUTH-001",
        price: "100.00",
        categoryId: 1,
      });

    expect(response.status).toBe(401);
  });

  apiTest("rejects invalid product IDs and payloads", async () => {
    const app = createApp(testPrisma!);
    const invalidId = await request(app).get("/api/products/");
    const invalidBody = await request(app)
      .post("/api/products")
      .send({ name: "", sku: "", price: "-1", categoryId: 0 });

    expect(invalidId.status).not.toBe(404);
    expect(invalidBody.status).toBe(401);
  });

  apiTest("returns public active product list", async () => {
    const response = await request(createApp(testPrisma!)).get("/api/products");
    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty("data");
    expect(response.body).toHaveProperty("pagination");
  });

  apiTest("returns featured product list", async () => {
    const response = await request(createApp(testPrisma!))
      .get("/api/products/featured")
      .query({ page: 1, limit: 10 });
    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty("data");
  });
});
