import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app";

const app = createApp();

function collectReferences(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap(collectReferences);
  }
  if (typeof value !== "object" || value === null) {
    return [];
  }

  const record = value as Record<string, unknown>;
  const ownReference =
    typeof record.$ref === "string" ? [record.$ref] : [];
  return [...ownReference, ...Object.values(record).flatMap(collectReferences)];
}

function resolveLocalReference(document: unknown, reference: string): unknown {
  if (!reference.startsWith("#/")) {
    return undefined;
  }

  return reference
    .slice(2)
    .split("/")
    .reduce<unknown>((value, segment) => {
      if (typeof value !== "object" || value === null) {
        return undefined;
      }
      const key = segment.replace(/~1/g, "/").replace(/~0/g, "~");
      return (value as Record<string, unknown>)[key];
    }, document);
}

describe("Swagger documentation", () => {
  it("serves the OpenAPI document for all mounted Auth and Users routes", async () => {
    const response = await request(app).get("/api-docs.json");

    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe("3.0.3");
    expect(response.body.servers).toContainEqual({ url: "/api", description: "API base path" });
    expect(Object.keys(response.body.paths)).toEqual(
      expect.arrayContaining([
        "/auth/register",
        "/auth/login",
        "/auth/refresh",
        "/auth/logout",
        "/users/me",
        "/users/addresses",
        "/users/addresses/{addressId}",
        "/users/me/addresses",
        "/users/me/addresses/{addressId}",
      ]),
    );
    expect(
      response.body.paths["/users/addresses"].post.security,
    ).toEqual([{ bearerAuth: [] }]);
    expect(
      response.body.paths["/users/me/addresses"].get.deprecated,
    ).not.toBe(true);
    expect(
      response.body.paths["/users/me/addresses/{addressId}"].delete.deprecated,
    ).not.toBe(true);
    expect(
      response.body.components.schemas.CreateAddressRequest.properties,
    ).not.toHaveProperty("userId");
  });

  it("contains no unresolved local OpenAPI references", async () => {
    const response = await request(app).get("/api-docs.json");
    const references = collectReferences(response.body);

    expect(references.length).toBeGreaterThan(0);
    for (const reference of references) {
      expect(resolveLocalReference(response.body, reference)).toBeDefined();
    }
  });

  it("serves the Swagger UI", async () => {
    const response = await request(app).get("/api-docs/");

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/text\/html/);
    expect(response.text).toContain("Swagger UI");
  });
});
