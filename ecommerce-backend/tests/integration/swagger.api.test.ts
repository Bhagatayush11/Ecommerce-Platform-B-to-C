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
  it("documents product image routes and image fields in product responses", async () => {
    const response = await request(app).get("/api-docs.json");

    expect(response.status).toBe(200);
    expect(Object.keys(response.body.paths)).toEqual(
      expect.arrayContaining([
        "/products/{productId}/images",
        "/products/{productId}/images/{imageId}/primary",
        "/products/{productId}/images/reorder",
        "/product-images/{imageId}",
      ]),
    );
    expect(
      response.body.paths["/products/{productId}/images"].post.security,
    ).toEqual([{ bearerAuth: [] }]);
    expect(
      response.body.paths["/products/{productId}/images"].post.requestBody
        .content["multipart/form-data"].schema,
    ).toEqual({ $ref: "#/components/schemas/UploadProductImagesRequest" });
    expect(response.body.components.schemas.ProductCore.properties)
      .toHaveProperty("primaryImage");
    expect(response.body.components.schemas.Product.allOf[1].properties)
      .toHaveProperty("images");
    expect(
      response.body.components.schemas.ProductList.properties.data.items,
    ).toEqual({ $ref: "#/components/schemas/ProductListItem" });
  });

  it("documents canonical Auth, Users, and Categories routes without address aliases", async () => {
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
        "/categories",
        "/categories/slug/{slug}",
        "/categories/{id}",
        "/admin/me",
        "/admin/users",
        "/admin/users/{id}",
        "/admin/users/{id}/status",
      ]),
    );
    const documentedPaths = response.body.paths as Record<
      string,
      Record<string, { tags?: string[] }>
    >;
    const adminOperations = Object.entries(documentedPaths)
      .flatMap(([path, operations]) =>
        Object.entries(operations)
          .filter(([, operation]) => operation.tags?.includes("Admin"))
          .map(([method]) => `${method.toUpperCase()} ${path}`),
      )
      .sort();
    expect(adminOperations).toEqual(
      [
        "GET /admin/me",
        "PATCH /admin/me",
        "GET /admin/users",
        "POST /admin/users",
        "GET /admin/users/{id}",
        "PATCH /admin/users/{id}",
        "DELETE /admin/users/{id}",
        "PATCH /admin/users/{id}/status",
      ].sort(),
    );
    expect(response.body.components.schemas).not.toHaveProperty(
      "CreateAdminRequest",
    );
    expect(response.body.components.schemas).not.toHaveProperty(
      "UpdateRoleRequest",
    );
    expect(response.body.tags).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "Auth" }),
        expect.objectContaining({ name: "Users" }),
        expect.objectContaining({ name: "Admin" }),
      ]),
    );
    expect(response.body.paths["/admin/me"].get.security).toEqual([
      { bearerAuth: [] },
    ]);
    expect(response.body.paths).not.toHaveProperty("/users/me/addresses");
    expect(response.body.paths).not.toHaveProperty(
      "/users/me/addresses/{addressId}",
    );
    expect(
      response.body.paths["/users/addresses"].post.security,
    ).toEqual([{ bearerAuth: [] }]);
    const addressDelete =
      response.body.paths["/users/addresses/{addressId}"].delete;
    const categoryDelete = response.body.paths["/categories/{id}"].delete;
    expect(addressDelete.responses["200"].content["application/json"].schema)
      .toEqual({ $ref: "#/components/schemas/DeleteConfirmation" });
    expect(addressDelete.responses).not.toHaveProperty("204");
    expect(categoryDelete.responses["200"].content["application/json"].schema)
      .toEqual({ $ref: "#/components/schemas/DeleteConfirmation" });
    expect(categoryDelete.responses).not.toHaveProperty("204");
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
