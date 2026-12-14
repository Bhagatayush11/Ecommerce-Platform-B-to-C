import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { testPrisma } from "../setup/test-db";

const apiTest = it.skipIf(!testPrisma);

describe("Categories API", () => {
  beforeAll(async () => {
    await testPrisma?.$connect();
  });

  afterAll(async () => {
    await testPrisma?.$disconnect();
  });

  apiTest("rejects unauthorized category creation", async () => {
    const response = await request(createApp(testPrisma!))
      .post("/api/categories")
      .send({ name: "Unauthorized Category" });

    expect(response.status).toBe(401);
  });

  apiTest("rejects invalid category IDs and request bodies", async () => {
    const app = createApp(testPrisma!);
    const invalidId = await request(app).get("/api/categories/not-an-integer");
    const invalidBody = await request(app)
      .post("/api/categories")
      .send({ name: "" });

    expect(invalidId.status).toBe(400);
    expect(invalidBody.status).toBe(401);
  });

  apiTest("returns public active category list", async () => {
    const response = await request(createApp(testPrisma!)).get("/api/categories");
    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty("data");
    expect(response.body).toHaveProperty("pagination");
  });
});
