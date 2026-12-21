import { Express } from "express";
import { OpenAPIV3 } from "openapi-types";
import swaggerUi from "swagger-ui-express";
import { AddressType, UserStatus } from "../../generated/prisma";
import {
  APP_CONSTANTS,
  HTTP_STATUS,
  ROLES,
  VALIDATION_LIMITS,
} from "../common/constants";

const ref = (name: string): OpenAPIV3.ReferenceObject => ({
  $ref: `#/components/schemas/${name}`,
});

const responseRef = (name: string): OpenAPIV3.ReferenceObject => ({
  $ref: `#/components/responses/${name}`,
});

const addressIdParameter: OpenAPIV3.ParameterObject = {
  name: "addressId",
  in: "path",
  required: true,
  description: "ID of an address owned by the authenticated user.",
  schema: {
    type: "string",
    minLength: VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH,
    maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH,
  },
};

const addressIdParameterRef: OpenAPIV3.ReferenceObject = {
  $ref: "#/components/parameters/AddressId",
};

const bearerSecurity: OpenAPIV3.SecurityRequirementObject[] = [
  { bearerAuth: [] },
];

const addressListOperation: OpenAPIV3.OperationObject = {
  tags: ["Users"],
  operationId: "listMyAddresses",
  summary: "List my addresses",
  description: "Returns addresses belonging to the authenticated user.",
  security: bearerSecurity,
  responses: {
    "200": {
      description: "Address list.",
      content: {
        "application/json": {
          schema: { type: "array", items: ref("Address") },
        },
      },
    },
    "401": responseRef("Unauthorized"),
    "500": responseRef("InternalServerError"),
  },
};

const createAddressOperation: OpenAPIV3.OperationObject = {
  tags: ["Users"],
  operationId: "createMyAddress",
  summary: "Add an address",
  description:
    "Creates an address for the authenticated user. Ownership always comes from the bearer token; `userId` is not accepted.",
  security: bearerSecurity,
  requestBody: {
    required: true,
    content: {
      "application/json": {
        schema: ref("CreateAddressRequest"),
        example: {
          type: AddressType.HOME,
          fullName: "Aarav Sharma",
          phone: "+919876543210",
          addressLine1: "12 Example Road",
          addressLine2: "Apartment 4B",
          city: "Mumbai",
          state: "Maharashtra",
          country: "India",
          postalCode: "400001",
          isDefault: true,
        },
      },
    },
  },
  responses: {
    "201": {
      description: "Address created.",
      content: {
        "application/json": { schema: ref("Address") },
      },
    },
    "400": responseRef("BadRequest"),
    "401": responseRef("Unauthorized"),
    "500": responseRef("InternalServerError"),
  },
};

const getAddressOperation: OpenAPIV3.OperationObject = {
  tags: ["Users"],
  operationId: "getMyAddress",
  summary: "Get an address",
  description:
    "Returns an address only when it belongs to the authenticated user.",
  security: bearerSecurity,
  parameters: [addressIdParameterRef],
  responses: {
    "200": {
      description: "Address details.",
      content: {
        "application/json": { schema: ref("Address") },
      },
    },
    "400": responseRef("BadRequest"),
    "401": responseRef("Unauthorized"),
    "404": responseRef("NotFound"),
    "500": responseRef("InternalServerError"),
  },
};

const updateAddressOperation: OpenAPIV3.OperationObject = {
  tags: ["Users"],
  operationId: "updateMyAddress",
  summary: "Update an address",
  description:
    "Updates an address only when it belongs to the authenticated user. Setting `isDefault` to true unsets the user's previous default address.",
  security: bearerSecurity,
  parameters: [addressIdParameterRef],
  requestBody: {
    required: true,
    content: {
      "application/json": {
        schema: ref("UpdateAddressRequest"),
        example: { city: "Pune", isDefault: true },
      },
    },
  },
  responses: {
    "200": {
      description: "Address updated.",
      content: {
        "application/json": { schema: ref("Address") },
      },
    },
    "400": responseRef("BadRequest"),
    "401": responseRef("Unauthorized"),
    "404": responseRef("NotFound"),
    "500": responseRef("InternalServerError"),
  },
};

const deleteAddressOperation: OpenAPIV3.OperationObject = {
  tags: ["Users"],
  operationId: "deleteMyAddress",
  summary: "Delete an address",
  description:
    "Deletes an address only when it belongs to the authenticated user.",
  security: bearerSecurity,
  parameters: [addressIdParameterRef],
  responses: {
    "200": {
      description: "Address deleted.",
      content: {
        "application/json": { schema: ref("DeleteConfirmation") },
      },
    },
    "400": responseRef("BadRequest"),
    "401": responseRef("Unauthorized"),
    "404": responseRef("NotFound"),
    "500": responseRef("InternalServerError"),
  },
};

export const swaggerDocument: OpenAPIV3.Document = {
  openapi: "3.0.3",
  info: {
    title: "Ecommerce API",
    version: "1.0.0",
    description:
      "Shared authentication and user/admin profile endpoints for the ecommerce backend.",
  },
  servers: [{ url: "/api", description: "API base path" }],
  tags: [
    { name: "Auth", description: "User registration and shared token sessions." },
    { name: "Users", description: "Authenticated user profile and addresses." },
    { name: "Admin", description: "ADMIN-only account and user management." },
    { name: "Categories", description: "Public and administrative category management." },
    { name: "Products", description: "Public product browsing and administrative product management." },
    { name: "Product Images", description: "Product image browsing and administrative image management." },
  ],
  paths: {
    "/products": {
      get: {
        tags: ["Products"],
        operationId: "listProducts",
        summary: "List products",
        description: "Lists active products publicly. AUTHENTICATED ADMIN users with products:read may filter and view all statuses.",
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
          { name: "search", in: "query", schema: { type: "string", maxLength: 100 } },
          { name: "sku", in: "query", schema: { type: "string", maxLength: 100 } },
          { name: "categoryId", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "status", in: "query", description: "ADMIN only.", schema: { type: "string", enum: ["DRAFT", "ACTIVE", "ARCHIVED"] } },
          { name: "brand", in: "query", schema: { type: "string", maxLength: 100 } },
          { name: "minPrice", in: "query", schema: { type: "string", pattern: "^(?:0|[1-9][0-9]*)(?:\\.[0-9]{1,2})?$" } },
          { name: "maxPrice", in: "query", schema: { type: "string", pattern: "^(?:0|[1-9][0-9]*)(?:\\.[0-9]{1,2})?$" } },
          { name: "isFeatured", in: "query", schema: { type: "boolean" } },
          { name: "sortBy", in: "query", schema: { type: "string", enum: ["price", "name", "createdAt", "updatedAt"], default: "createdAt" } },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "desc" } },
        ],
        responses: {
          "200": { description: "Paginated product list.", content: { "application/json": { schema: ref("ProductList") } } },
          "400": responseRef("BadRequest"),
          "500": responseRef("InternalServerError"),
        },
      },
      post: {
        tags: ["Products"],
        operationId: "createProduct",
        summary: "Create a product",
        description: "Requires the ADMIN role and products:create permission.",
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("CreateProductRequest"),
              example: {
                name: "Wireless Headphones",
                sku: "WH-100-BLK",
                description: "Noise cancelling wireless headphones",
                shortDescription: "Premium wireless audio",
                brand: "Example",
                price: "4999.00",
                compareAtPrice: "5999.00",
                categoryId: 1,
                status: "ACTIVE",
                isFeatured: true,
              },
            },
          },
        },
        responses: {
          "201": { description: "Product created.", content: { "application/json": { schema: ref("Product") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "409": responseRef("Conflict"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/products/featured": {
      get: {
        tags: ["Products"],
        operationId: "listFeaturedProducts",
        summary: "List featured products",
        description: "Returns active featured products from active categories.",
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
        ],
        responses: {
          "200": { description: "Paginated featured product list.", content: { "application/json": { schema: ref("ProductList") } } },
          "400": responseRef("BadRequest"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/products/slug/{slug}": {
      get: {
        tags: ["Products"],
        operationId: "getProductBySlug",
        summary: "Get a product by slug",
        parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string", maxLength: 200 } }],
        responses: {
          "200": { description: "Product details.", content: { "application/json": { schema: ref("Product") } } },
          "400": responseRef("BadRequest"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/products/{id}": {
      get: {
        tags: ["Products"],
        operationId: "getProductById",
        summary: "Get a product by ID",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        responses: {
          "200": { description: "Product details.", content: { "application/json": { schema: ref("Product") } } },
          "400": responseRef("BadRequest"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
      patch: {
        tags: ["Products"],
        operationId: "updateProduct",
        summary: "Update a product",
        description: "Requires the ADMIN role and products:update permission.",
        security: bearerSecurity,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        requestBody: { required: true, content: { "application/json": { schema: ref("UpdateProductRequest"), example: { price: "4499.00", isFeatured: false } } } },
        responses: {
          "200": { description: "Product updated.", content: { "application/json": { schema: ref("Product") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "409": responseRef("Conflict"),
          "500": responseRef("InternalServerError"),
        },
      },
      delete: {
        tags: ["Products"],
        operationId: "archiveProduct",
        summary: "Archive a product",
        description: "Archives a product instead of physically deleting it. Requires the ADMIN role and products:delete permission.",
        security: bearerSecurity,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        responses: {
          "200": { description: "Product archived.", content: { "application/json": { schema: ref("DeleteConfirmation") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/products/{productId}/images": {
      get: {
        tags: ["Product Images"],
        operationId: "listProductImages",
        summary: "List images for a product",
        description: "Lists active product images publicly. AUTHENTICATED ADMIN users with products:read may view images for all product statuses.",
        parameters: [{ name: "productId", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        responses: {
          "200": { description: "Product images.", content: { "application/json": { schema: ref("ProductImageList") } } },
          "400": responseRef("BadRequest"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
      post: {
        tags: ["Product Images"],
        operationId: "uploadProductImages",
        summary: "Upload product images",
        description: "Requires the ADMIN role and products:update permission. Uploads JPEG, PNG, or WebP images.",
        security: bearerSecurity,
        parameters: [{ name: "productId", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: ref("UploadProductImagesRequest"),
              encoding: { altTexts: { contentType: "application/json" } },
            },
          },
        },
        responses: {
          "201": { description: "Images uploaded.", content: { "application/json": { schema: ref("ProductImageList") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
          "503": { description: "Cloudinary image storage is not configured.", content: { "application/json": { schema: ref("ApiError") } } },
        },
      },
    },
    "/products/{productId}/images/{imageId}/primary": {
      patch: {
        tags: ["Product Images"],
        operationId: "setPrimaryProductImage",
        summary: "Set a product's primary image",
        description: "Requires the ADMIN role and products:update permission.",
        security: bearerSecurity,
        parameters: [
          { name: "productId", in: "path", required: true, schema: { type: "string", maxLength: 30 } },
          { name: "imageId", in: "path", required: true, schema: { type: "string", maxLength: 30 } },
        ],
        responses: {
          "200": { description: "Primary image updated.", content: { "application/json": { schema: ref("ProductImage") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/products/{productId}/images/reorder": {
      patch: {
        tags: ["Product Images"],
        operationId: "reorderProductImages",
        summary: "Reorder a product's images",
        description: "Requires the ADMIN role and products:update permission. Provide every image ID for the product exactly once.",
        security: bearerSecurity,
        parameters: [{ name: "productId", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        requestBody: { required: true, content: { "application/json": { schema: ref("ReorderProductImagesRequest") } } },
        responses: {
          "200": { description: "Images reordered.", content: { "application/json": { schema: ref("ProductImageList") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/product-images/{imageId}": {
      get: {
        tags: ["Product Images"],
        operationId: "getProductImage",
        summary: "Get a product image",
        description: "Active product images are public. AUTHENTICATED ADMIN users with products:read may view images for all product statuses.",
        parameters: [{ name: "imageId", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        responses: {
          "200": { description: "Product image details.", content: { "application/json": { schema: ref("ProductImage") } } },
          "400": responseRef("BadRequest"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
      patch: {
        tags: ["Product Images"],
        operationId: "updateProductImage",
        summary: "Update product image metadata",
        description: "Requires the ADMIN role and products:update permission.",
        security: bearerSecurity,
        parameters: [{ name: "imageId", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        requestBody: { required: true, content: { "application/json": { schema: ref("UpdateProductImageRequest") } } },
        responses: {
          "200": { description: "Product image updated.", content: { "application/json": { schema: ref("ProductImage") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
      delete: {
        tags: ["Product Images"],
        operationId: "deleteProductImage",
        summary: "Delete a product image",
        description: "Requires the ADMIN role and products:delete permission.",
        security: bearerSecurity,
        parameters: [{ name: "imageId", in: "path", required: true, schema: { type: "string", maxLength: 30 } }],
        responses: {
          "200": { description: "Product image deleted.", content: { "application/json": { schema: ref("DeleteConfirmation") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/auth/register": {
      post: {
        tags: ["Auth"],
        operationId: "registerUser",
        summary: "Register a user",
        description:
          "Creates a USER account, returns a short-lived access token, and sets an HttpOnly refresh-token cookie.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("RegisterRequest"),
              example: {
                firstName: "Aarav",
                lastName: "Sharma",
                email: "aarav@example.com",
                phone: "+919876543210",
                password: "A-strong-password-2026",
              },
            },
          },
        },
        responses: {
          "201": {
            description: "User registered; an HttpOnly refresh-token cookie is set.",
            headers: {
              "Set-Cookie": {
                description: "HttpOnly refresh-token cookie.",
                schema: { type: "string" },
              },
            },
            content: {
              "application/json": { schema: ref("AuthSession") },
            },
          },
          "400": responseRef("BadRequest"),
          "409": responseRef("Conflict"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        operationId: "loginUser",
        summary: "Log in",
        description:
          "Authenticates with exactly one identifier: email or phone, plus password. Returns a short-lived access token and sets an HttpOnly refresh-token cookie.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("LoginRequest"),
              examples: {
                email: {
                  summary: "Login with email",
                  value: {
                    email: "aarav@example.com",
                    password: "A-strong-password-2026",
                  },
                },
                phone: {
                  summary: "Login with phone",
                  value: {
                    phone: "+919876543210",
                    password: "A-strong-password-2026",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Login successful; an HttpOnly refresh-token cookie is set.",
            headers: {
              "Set-Cookie": {
                description: "HttpOnly refresh-token cookie.",
                schema: { type: "string" },
              },
            },
            content: {
              "application/json": { schema: ref("AuthSession") },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/auth/refresh": {
      post: {
        tags: ["Auth"],
        operationId: "refreshSession",
        summary: "Refresh tokens",
        description:
          "Rotates the HttpOnly refresh-token cookie (or an optional refreshToken request field) and returns a new short-lived access token. The previous token is revoked and cannot be reused.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("RefreshTokenRequest"),
              example: { refreshToken: "<refresh-token>" },
            },
          },
        },
        responses: {
          "200": {
            description: "Access token refreshed and refresh-token cookie rotated.",
            headers: {
              "Set-Cookie": {
                description: "Rotated HttpOnly refresh-token cookie.",
                schema: { type: "string" },
              },
            },
            content: {
              "application/json": { schema: ref("AuthSession") },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        operationId: "logoutUser",
        summary: "Log out",
        description:
          "Revokes the refresh-token cookie (or supplied refreshToken body field) and clears the cookie.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("RefreshTokenRequest"),
              example: { refreshToken: "<refresh-token>" },
            },
          },
        },
        responses: {
          "204": {
            description: "Refresh token revoked and cookie cleared.",
            headers: {
              "Set-Cookie": {
                description: "Expired refresh-token cookie.",
                schema: { type: "string" },
              },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/categories": {
      get: {
        tags: ["Categories"],
        operationId: "listCategories",
        summary: "List categories",
        description: "Lists categories. Public requests receive active categories only; an authenticated ADMIN with categories:manage may include inactive categories.",
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
          { name: "search", in: "query", schema: { type: "string", maxLength: 100 } },
          { name: "isActive", in: "query", schema: { type: "boolean" } },
          { name: "parentId", in: "query", schema: { type: "integer", minimum: 1, nullable: true } },
          { name: "sortBy", in: "query", schema: { type: "string", enum: ["name", "createdAt", "updatedAt"], default: "createdAt" } },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "desc" } },
        ],
        responses: {
          "200": { description: "Paginated category list.", content: { "application/json": { schema: ref("CategoryList") } } },
          "400": responseRef("BadRequest"),
          "500": responseRef("InternalServerError"),
        },
      },
      post: {
        tags: ["Categories"],
        operationId: "createCategory",
        summary: "Create a category",
        description: "Creates a category. Requires the ADMIN role and categories:manage permission.",
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: { "application/json": { schema: ref("CreateCategoryRequest"), example: { name: "Electronics", slug: "electronics", description: "Electronic products", isActive: true } } },
        },
        responses: {
          "201": { description: "Category created.", content: { "application/json": { schema: ref("Category") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "409": responseRef("Conflict"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/categories/slug/{slug}": {
      get: {
        tags: ["Categories"],
        operationId: "getCategoryBySlug",
        summary: "Get a category by slug",
        description: "Returns an active category publicly. ADMIN users with categories:manage may retrieve inactive categories.",
        parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string", maxLength: 120 } }],
        responses: {
          "200": { description: "Category details.", content: { "application/json": { schema: ref("Category") } } },
          "400": responseRef("BadRequest"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/categories/{id}": {
      get: {
        tags: ["Categories"],
        operationId: "getCategoryById",
        summary: "Get a category by integer ID",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        responses: {
          "200": { description: "Category details.", content: { "application/json": { schema: ref("Category") } } },
          "400": responseRef("BadRequest"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
      patch: {
        tags: ["Categories"],
        operationId: "updateCategory",
        summary: "Update a category",
        description: "Updates category fields. Requires the ADMIN role and categories:manage permission.",
        security: bearerSecurity,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        requestBody: { required: true, content: { "application/json": { schema: ref("UpdateCategoryRequest"), example: { isActive: false } } } },
        responses: {
          "200": { description: "Category updated.", content: { "application/json": { schema: ref("Category") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "409": responseRef("Conflict"),
          "500": responseRef("InternalServerError"),
        },
      },
      delete: {
        tags: ["Categories"],
        operationId: "deleteCategory",
        summary: "Delete a category",
        description: "Deletes a category only if it has no subcategories and no products use it.",
        security: bearerSecurity,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        responses: {
          "200": {
            description: "Category deleted.",
            content: {
              "application/json": { schema: ref("DeleteConfirmation") },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/users/me": {
      get: {
        tags: ["Users"],
        operationId: "getMyProfile",
        summary: "Get my profile",
        description:
          "Returns the authenticated user's profile, addresses, roles, and permissions.",
        security: bearerSecurity,
        responses: {
          "200": {
            description: "Complete user profile.",
            content: {
              "application/json": { schema: ref("CompleteUser") },
            },
          },
          "401": responseRef("Unauthorized"),
          "404": responseRef("NotFound"),
          "500": responseRef("InternalServerError"),
        },
      },
      patch: {
        tags: ["Users"],
        operationId: "updateMyProfile",
        summary: "Update my profile",
        description:
          "Updates the authenticated user's editable profile fields. Roles and permissions cannot be changed here.",
        security: bearerSecurity,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: ref("UpdateProfileRequest"),
              example: {
                firstName: "Aarav",
                avatarUrl: "https://example.com/avatar.png",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Updated user profile.",
            content: {
              "application/json": { schema: ref("User") },
            },
          },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "404": responseRef("NotFound"),
          "409": responseRef("Conflict"),
          "500": responseRef("InternalServerError"),
        },
      },
    },
    "/users/addresses": {
      get: addressListOperation,
      post: createAddressOperation,
    },
    "/users/addresses/{addressId}": {
      get: getAddressOperation,
      patch: updateAddressOperation,
      delete: deleteAddressOperation,
    },
    "/admin/me": {
      get: {
        tags: ["Admin"],
        operationId: "getAdminProfile",
        summary: "Get the authenticated admin profile",
        description: "Requires the ADMIN role and users:read permission.",
        security: bearerSecurity,
        responses: {
          "200": { description: "Admin profile.", content: { "application/json": { schema: ref("AdminAccount") } } },
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
        },
      },
      patch: {
        tags: ["Admin"],
        operationId: "updateAdminProfile",
        summary: "Update the authenticated admin profile",
        description: "Requires the ADMIN role and users:update permission. Role and authentication fields are not editable.",
        security: bearerSecurity,
        requestBody: { required: true, content: { "application/json": { schema: ref("UpdateAdminProfileRequest") } } },
        responses: {
          "200": { description: "Updated admin profile.", content: { "application/json": { schema: ref("AdminAccount") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
        },
      },
    },
    "/admin/users": {
      get: {
        tags: ["Admin"],
        operationId: "listUsersForAdmin",
        summary: "List users",
        description: "Requires ADMIN role and users:read permission. Results are paginated.",
        security: bearerSecurity,
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
          { name: "search", in: "query", schema: { type: "string", maxLength: 100 } },
          { name: "status", in: "query", schema: ref("UserStatus") },
        ],
        responses: {
          "200": { description: "Paginated user accounts.", content: { "application/json": { schema: ref("AdminUserList") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
        },
      },
    },
    "/admin/users/{id}": {
      get: {
        tags: ["Admin"],
        operationId: "getUserForAdmin",
        summary: "View a user account",
        description: "Requires ADMIN role and users:read permission.",
        security: bearerSecurity,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH } }],
        responses: {
          "200": { description: "User account.", content: { "application/json": { schema: ref("AdminAccount") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
        },
      },
    },
    "/admin/users/{id}/status": {
      patch: {
        tags: ["Admin"],
        operationId: "updateUserStatusForAdmin",
        summary: "Activate or deactivate a user",
        description: "Requires ADMIN role and users:update permission. Deactivation revokes active refresh tokens.",
        security: bearerSecurity,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH } }],
        requestBody: { required: true, content: { "application/json": { schema: ref("UpdateStatusRequest") } } },
        responses: {
          "200": { description: "Updated user account status.", content: { "application/json": { schema: ref("AdminAccount") } } },
          "400": responseRef("BadRequest"),
          "401": responseRef("Unauthorized"),
          "403": responseRef("Forbidden"),
          "404": responseRef("NotFound"),
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Paste the access token returned by an Auth endpoint.",
      },
    },
    parameters: { AddressId: addressIdParameter },
    responses: {
      BadRequest: {
        description: "Request validation failed.",
        content: {
          "application/json": { schema: ref("ApiError") },
        },
      },
      Unauthorized: {
        description: "Authentication failed or the credentials/token are invalid.",
        content: {
          "application/json": { schema: ref("ApiError") },
        },
      },
      Forbidden: {
        description: "The authenticated user lacks the required permission.",
        content: {
          "application/json": { schema: ref("ApiError") },
        },
      },
      NotFound: {
        description: "The requested resource was not found or is not owned by the user.",
        content: {
          "application/json": { schema: ref("ApiError") },
        },
      },
      Conflict: {
        description: "A user with the supplied email or phone already exists.",
        content: {
          "application/json": { schema: ref("ApiError") },
        },
      },
      InternalServerError: {
        description: "Unexpected server error.",
        content: {
          "application/json": { schema: ref("ApiError") },
        },
      },
    },
    schemas: {
      ApiError: {
        type: "object",
        required: ["error"],
        properties: {
          error: { type: "string" },
          details: {
            type: "array",
            items: ref("ValidationIssue"),
          },
        },
      },
      DeleteConfirmation: {
        type: "object",
        required: ["success", "message", "data"],
        properties: {
          success: { type: "boolean", enum: [true] },
          message: { type: "string" },
          data: { type: "string", nullable: true, enum: [null] },
        },
      },
      ProductCore: {
        type: "object",
        required: ["id", "name", "slug", "sku", "price", "categoryId", "category", "primaryImage", "status", "isFeatured", "createdAt", "updatedAt"],
        properties: {
          id: { type: "string", maxLength: 30 },
          name: { type: "string", maxLength: 200 },
          slug: { type: "string", maxLength: 200 },
          sku: { type: "string", maxLength: 100 },
          description: { type: "string", nullable: true, maxLength: 10000 },
          shortDescription: { type: "string", nullable: true, maxLength: 500 },
          brand: { type: "string", nullable: true, maxLength: 100 },
          price: { type: "string", description: "Fixed-point decimal serialized with two decimal places." },
          compareAtPrice: { type: "string", nullable: true, description: "Fixed-point decimal serialized with two decimal places." },
          categoryId: { type: "integer", minimum: 1 },
          category: {
            type: "object",
            required: ["id", "name", "slug", "isActive"],
            properties: {
              id: { type: "integer", minimum: 1 },
              name: { type: "string" },
              slug: { type: "string" },
              isActive: { type: "boolean" },
            },
          },
          primaryImage: { allOf: [ref("ProductImageSummary")], nullable: true },
          status: { type: "string", enum: ["DRAFT", "ACTIVE", "ARCHIVED"] },
          isFeatured: { type: "boolean" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      Product: {
        allOf: [
          ref("ProductCore"),
          {
            type: "object",
            required: ["images"],
            properties: {
              images: { type: "array", items: ref("ProductImageSummary") },
            },
          },
        ],
      },
      ProductListItem: ref("ProductCore"),
      ProductList: {
        type: "object",
        required: ["data", "pagination"],
        properties: {
          data: { type: "array", items: ref("ProductListItem") },
          pagination: {
            type: "object",
            required: ["page", "limit", "total", "totalPages"],
            properties: {
              page: { type: "integer", minimum: 1 },
              limit: { type: "integer", minimum: 1 },
              total: { type: "integer", minimum: 0 },
              totalPages: { type: "integer", minimum: 0 },
            },
          },
        },
      },
      ProductImageSummary: {
        type: "object",
        required: ["id", "imageUrl", "altText", "isPrimary", "position"],
        properties: {
          id: { type: "string", maxLength: 30 },
          imageUrl: { type: "string", format: "uri", maxLength: 1000 },
          altText: { type: "string", nullable: true, maxLength: 255 },
          isPrimary: { type: "boolean" },
          position: { type: "integer", minimum: 0 },
        },
      },
      ProductImage: {
        type: "object",
        required: ["id", "productId", "imageUrl", "altText", "isPrimary", "position", "createdAt", "updatedAt"],
        properties: {
          id: { type: "string", maxLength: 30 },
          productId: { type: "string", maxLength: 30 },
          imageUrl: { type: "string", format: "uri", maxLength: 1000 },
          altText: { type: "string", nullable: true, maxLength: 255 },
          isPrimary: { type: "boolean" },
          position: { type: "integer", minimum: 0 },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      ProductImageList: {
        type: "object",
        required: ["data"],
        properties: {
          data: { type: "array", items: ref("ProductImage") },
        },
      },
      UploadProductImagesRequest: {
        type: "object",
        required: ["images"],
        properties: {
          images: {
            type: "array",
            minItems: 1,
            maxItems: 5,
            items: { type: "string", format: "binary" },
            description: "JPEG, PNG, or WebP files; maximum 5 MiB each.",
          },
          altTexts: {
            type: "string",
            description: "Optional JSON array of alt text values, one per uploaded image.",
            example: "[\"Front view\", \"Side view\"]",
          },
        },
      },
      UpdateProductImageRequest: {
        type: "object",
        minProperties: 1,
        additionalProperties: false,
        properties: {
          altText: { type: "string", nullable: true, maxLength: 255 },
          position: { type: "integer", minimum: 0, maximum: 4294967295 },
        },
      },
      ReorderProductImagesRequest: {
        type: "object",
        required: ["imageIds"],
        additionalProperties: false,
        properties: {
          imageIds: {
            type: "array",
            minItems: 1,
            maxItems: 20,
            uniqueItems: true,
            items: { type: "string", maxLength: 30 },
          },
        },
      },
      CreateProductRequest: {
        type: "object",
        required: ["name", "sku", "price", "categoryId"],
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 1, maxLength: 200 },
          slug: { type: "string", minLength: 1, maxLength: 200, pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
          sku: { type: "string", minLength: 1, maxLength: 100 },
          description: { type: "string", nullable: true, maxLength: 10000 },
          shortDescription: { type: "string", nullable: true, maxLength: 500 },
          brand: { type: "string", nullable: true, maxLength: 100 },
          price: { type: "string", pattern: "^(?:0|[1-9][0-9]*)(?:\\.[0-9]{1,2})?$" },
          compareAtPrice: { type: "string", nullable: true, pattern: "^(?:0|[1-9][0-9]*)(?:\\.[0-9]{1,2})?$" },
          categoryId: { type: "integer", minimum: 1 },
          status: { type: "string", enum: ["DRAFT", "ACTIVE", "ARCHIVED"], default: "DRAFT" },
          isFeatured: { type: "boolean", default: false },
        },
      },
      UpdateProductRequest: {
        type: "object",
        minProperties: 1,
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 1, maxLength: 200 },
          slug: { type: "string", minLength: 1, maxLength: 200, pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
          sku: { type: "string", minLength: 1, maxLength: 100 },
          description: { type: "string", nullable: true, maxLength: 10000 },
          shortDescription: { type: "string", nullable: true, maxLength: 500 },
          brand: { type: "string", nullable: true, maxLength: 100 },
          price: { type: "string", pattern: "^(?:0|[1-9][0-9]*)(?:\\.[0-9]{1,2})?$" },
          compareAtPrice: { type: "string", nullable: true, pattern: "^(?:0|[1-9][0-9]*)(?:\\.[0-9]{1,2})?$" },
          categoryId: { type: "integer", minimum: 1 },
          status: { type: "string", enum: ["DRAFT", "ACTIVE", "ARCHIVED"] },
          isFeatured: { type: "boolean" },
        },
      },
      Category: {
        type: "object",
        required: ["id", "name", "slug", "description", "imageUrl", "parentId", "isActive", "createdAt", "updatedAt"],
        properties: {
          id: { type: "integer", minimum: 1 },
          name: { type: "string", maxLength: 100 },
          slug: { type: "string", maxLength: 120 },
          description: { type: "string", nullable: true, maxLength: 5000 },
          imageUrl: { type: "string", format: "uri", nullable: true, maxLength: 500 },
          parentId: { type: "integer", minimum: 1, nullable: true },
          isActive: { type: "boolean" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      CategoryList: {
        type: "object",
        required: ["data", "pagination"],
        properties: {
          data: { type: "array", items: ref("Category") },
          pagination: {
            type: "object",
            required: ["page", "limit", "total", "totalPages"],
            properties: {
              page: { type: "integer", minimum: 1 },
              limit: { type: "integer", minimum: 1 },
              total: { type: "integer", minimum: 0 },
              totalPages: { type: "integer", minimum: 0 },
            },
          },
        },
      },
      CreateCategoryRequest: {
        type: "object",
        required: ["name"],
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 1, maxLength: 100 },
          slug: { type: "string", maxLength: 120, pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
          description: { type: "string", nullable: true, maxLength: 5000 },
          imageUrl: { type: "string", format: "uri", nullable: true, maxLength: 500 },
          parentId: { type: "integer", minimum: 1, nullable: true },
          isActive: { type: "boolean", default: true },
        },
      },
      UpdateCategoryRequest: {
        type: "object",
        minProperties: 1,
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 1, maxLength: 100 },
          slug: { type: "string", maxLength: 120, pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
          description: { type: "string", nullable: true, maxLength: 5000 },
          imageUrl: { type: "string", format: "uri", nullable: true, maxLength: 500 },
          parentId: { type: "integer", minimum: 1, nullable: true },
          isActive: { type: "boolean" },
        },
      },
      ValidationIssue: {
        type: "object",
        required: ["code", "path", "message"],
        properties: {
          code: { type: "string" },
          path: {
            type: "array",
            items: {
              oneOf: [{ type: "string" }, { type: "integer" }],
            },
          },
          message: { type: "string" },
        },
        additionalProperties: true,
      },
      UserStatus: {
        type: "string",
        enum: Object.values(UserStatus),
      },
      AddressType: {
        type: "string",
        enum: Object.values(AddressType),
      },
      User: {
        type: "object",
        required: [
          "id",
          "firstName",
          "lastName",
          "email",
          "phone",
          "status",
          "emailVerifiedAt",
          "phoneVerifiedAt",
          "avatarUrl",
          "createdAt",
          "updatedAt",
        ],
        properties: {
          id: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH },
          firstName: {
            type: "string",
            maxLength: VALIDATION_LIMITS.FIRST_NAME_MAX_LENGTH,
          },
          lastName: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.LAST_NAME_MAX_LENGTH,
          },
          email: {
            type: "string",
            format: "email",
            maxLength: VALIDATION_LIMITS.EMAIL_MAX_LENGTH,
          },
          phone: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH,
          },
          status: ref("UserStatus"),
          emailVerifiedAt: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          phoneVerifiedAt: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          avatarUrl: {
            type: "string",
            format: "uri",
            nullable: true,
            maxLength: VALIDATION_LIMITS.AVATAR_URL_MAX_LENGTH,
          },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      Permission: {
        type: "object",
        required: ["id", "key", "description"],
        properties: {
          id: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH },
          key: { type: "string", maxLength: 100 },
          description: { type: "string", nullable: true, maxLength: 255 },
        },
      },
      Role: {
        type: "object",
        required: ["id", "name", "description", "permissions"],
        properties: {
          id: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH },
          name: ref("RoleName"),
          description: { type: "string", nullable: true, maxLength: 255 },
          permissions: {
            type: "array",
            items: ref("Permission"),
          },
        },
      },
      RoleName: {
        type: "string",
        enum: [ROLES.USER, ROLES.ADMIN],
      },
      AdminAccount: {
        allOf: [
          ref("User"),
          {
            type: "object",
            required: ["roles"],
            properties: {
              roles: {
                type: "array",
                items: {
                  type: "object",
                  required: ["assignedAt", "role"],
                  properties: {
                    assignedAt: { type: "string", format: "date-time" },
                    role: ref("Role"),
                  },
                },
              },
            },
          },
        ],
      },
      AdminUserList: {
        type: "object",
        required: ["data", "pagination"],
        properties: {
          data: { type: "array", items: ref("AdminAccount") },
          pagination: {
            type: "object",
            required: ["page", "limit", "total", "totalPages"],
            properties: {
              page: { type: "integer", minimum: 1 },
              limit: { type: "integer", minimum: 1 },
              total: { type: "integer", minimum: 0 },
              totalPages: { type: "integer", minimum: 0 },
            },
          },
        },
      },
      UpdateAdminProfileRequest: {
        type: "object",
        minProperties: 1,
        additionalProperties: false,
        properties: {
          firstName: { type: "string", minLength: VALIDATION_LIMITS.FIRST_NAME_MIN_LENGTH, maxLength: VALIDATION_LIMITS.FIRST_NAME_MAX_LENGTH },
          lastName: { type: "string", nullable: true, maxLength: VALIDATION_LIMITS.LAST_NAME_MAX_LENGTH },
          phone: { type: "string", nullable: true, minLength: VALIDATION_LIMITS.PHONE_MIN_LENGTH, maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH },
          avatarUrl: { type: "string", format: "uri", nullable: true, maxLength: VALIDATION_LIMITS.AVATAR_URL_MAX_LENGTH },
        },
      },
      UpdateStatusRequest: {
        type: "object",
        required: ["status"],
        additionalProperties: false,
        properties: {
          status: { type: "string", enum: [UserStatus.ACTIVE, UserStatus.INACTIVE] },
        },
      },
      UserRole: {
        type: "object",
        required: ["userId", "roleId", "assignedAt", "role"],
        properties: {
          userId: {
            type: "string",
            maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH,
          },
          roleId: {
            type: "string",
            maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH,
          },
          assignedAt: { type: "string", format: "date-time" },
          role: ref("Role"),
        },
      },
      CompleteUser: {
        allOf: [
          ref("User"),
          {
            type: "object",
            required: ["addresses", "roles"],
            properties: {
              addresses: {
                type: "array",
                items: ref("Address"),
              },
              roles: {
                type: "array",
                items: ref("UserRole"),
              },
            },
          },
        ],
      },
      Address: {
        type: "object",
        required: [
          "id",
          "type",
          "fullName",
          "phone",
          "addressLine1",
          "addressLine2",
          "landmark",
          "city",
          "state",
          "country",
          "postalCode",
          "isDefault",
          "createdAt",
          "updatedAt",
        ],
        properties: {
          id: { type: "string", maxLength: VALIDATION_LIMITS.ID_MAX_LENGTH },
          type: ref("AddressType"),
          fullName: {
            type: "string",
            maxLength: VALIDATION_LIMITS.ADDRESS_NAME_MAX_LENGTH,
          },
          phone: {
            type: "string",
            maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH,
          },
          addressLine1: {
            type: "string",
            maxLength: VALIDATION_LIMITS.ADDRESS_LINE_MAX_LENGTH,
          },
          addressLine2: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.ADDRESS_LINE_MAX_LENGTH,
          },
          landmark: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.LANDMARK_MAX_LENGTH,
          },
          city: {
            type: "string",
            maxLength: VALIDATION_LIMITS.LOCALITY_MAX_LENGTH,
          },
          state: {
            type: "string",
            maxLength: VALIDATION_LIMITS.LOCALITY_MAX_LENGTH,
          },
          country: {
            type: "string",
            maxLength: VALIDATION_LIMITS.COUNTRY_MAX_LENGTH,
          },
          postalCode: {
            type: "string",
            maxLength: VALIDATION_LIMITS.POSTAL_CODE_MAX_LENGTH,
          },
          isDefault: { type: "boolean" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      AuthSession: {
        type: "object",
        required: ["user", "accessToken", "tokenType", "expiresIn"],
        properties: {
          user: ref("User"),
          accessToken: {
            type: "string",
            description: "Short-lived JWT access token.",
          },
          tokenType: {
            type: "string",
            enum: [APP_CONSTANTS.BEARER_TOKEN_TYPE],
          },
          expiresIn: {
            type: "integer",
            description: "Access token lifetime in seconds.",
            example: 900,
          },
        },
      },
      RegisterRequest: {
        type: "object",
        additionalProperties: false,
        required: ["firstName", "email", "password"],
        properties: {
          firstName: {
            type: "string",
            minLength: VALIDATION_LIMITS.FIRST_NAME_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.FIRST_NAME_MAX_LENGTH,
          },
          lastName: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.LAST_NAME_MAX_LENGTH,
          },
          email: {
            type: "string",
            format: "email",
            maxLength: VALIDATION_LIMITS.EMAIL_MAX_LENGTH,
            description: "Normalized to lowercase.",
          },
          phone: {
            type: "string",
            nullable: true,
            minLength: VALIDATION_LIMITS.PHONE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH,
          },
          password: {
            type: "string",
            format: "password",
            minLength: VALIDATION_LIMITS.PASSWORD_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.PASSWORD_MAX_LENGTH,
          },
        },
      },
      LoginRequest: {
        oneOf: [
          {
            type: "object",
            additionalProperties: false,
            required: ["email", "password"],
            properties: {
              email: {
                type: "string",
                format: "email",
                maxLength: VALIDATION_LIMITS.EMAIL_MAX_LENGTH,
              },
              password: {
                type: "string",
                format: "password",
                minLength: VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH,
                maxLength: VALIDATION_LIMITS.PASSWORD_MAX_LENGTH,
              },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["phone", "password"],
            properties: {
              phone: {
                type: "string",
                minLength: VALIDATION_LIMITS.PHONE_MIN_LENGTH,
                maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH,
              },
              password: {
                type: "string",
                format: "password",
                minLength: VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH,
                maxLength: VALIDATION_LIMITS.PASSWORD_MAX_LENGTH,
              },
            },
          },
        ],
      },
      RefreshTokenRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          refreshToken: {
            type: "string",
            minLength: VALIDATION_LIMITS.NON_EMPTY_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.REFRESH_TOKEN_MAX_LENGTH,
          },
        },
      },
      UpdateProfileRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          firstName: {
            type: "string",
            minLength: VALIDATION_LIMITS.FIRST_NAME_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.FIRST_NAME_MAX_LENGTH,
          },
          lastName: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.LAST_NAME_MAX_LENGTH,
          },
          phone: {
            type: "string",
            nullable: true,
            minLength: VALIDATION_LIMITS.PHONE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH,
          },
          avatarUrl: {
            type: "string",
            format: "uri",
            nullable: true,
            maxLength: VALIDATION_LIMITS.AVATAR_URL_MAX_LENGTH,
          },
        },
      },
      CreateAddressRequest: {
        type: "object",
        additionalProperties: false,
        required: [
          "fullName",
          "phone",
          "addressLine1",
          "city",
          "state",
          "postalCode",
        ],
        properties: {
          type: {
            allOf: [ref("AddressType")],
            description: "Defaults to HOME.",
            default: AddressType.HOME,
          },
          fullName: {
            type: "string",
            minLength: VALIDATION_LIMITS.ADDRESS_NAME_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.ADDRESS_NAME_MAX_LENGTH,
          },
          phone: {
            type: "string",
            minLength: VALIDATION_LIMITS.PHONE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH,
          },
          addressLine1: {
            type: "string",
            minLength: VALIDATION_LIMITS.ADDRESS_LINE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.ADDRESS_LINE_MAX_LENGTH,
          },
          addressLine2: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.ADDRESS_LINE_MAX_LENGTH,
          },
          landmark: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.LANDMARK_MAX_LENGTH,
          },
          city: {
            type: "string",
            minLength: VALIDATION_LIMITS.LOCALITY_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.LOCALITY_MAX_LENGTH,
          },
          state: {
            type: "string",
            minLength: VALIDATION_LIMITS.LOCALITY_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.LOCALITY_MAX_LENGTH,
          },
          country: {
            type: "string",
            minLength: VALIDATION_LIMITS.COUNTRY_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.COUNTRY_MAX_LENGTH,
            default: APP_CONSTANTS.DEFAULT_COUNTRY,
          },
          postalCode: {
            type: "string",
            minLength: VALIDATION_LIMITS.POSTAL_CODE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.POSTAL_CODE_MAX_LENGTH,
          },
          isDefault: {
            type: "boolean",
            default: APP_CONSTANTS.DEFAULT_ADDRESS_IS_DEFAULT,
          },
        },
      },
      UpdateAddressRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          type: ref("AddressType"),
          fullName: {
            type: "string",
            minLength: VALIDATION_LIMITS.ADDRESS_NAME_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.ADDRESS_NAME_MAX_LENGTH,
          },
          phone: {
            type: "string",
            minLength: VALIDATION_LIMITS.PHONE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.PHONE_MAX_LENGTH,
          },
          addressLine1: {
            type: "string",
            minLength: VALIDATION_LIMITS.ADDRESS_LINE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.ADDRESS_LINE_MAX_LENGTH,
          },
          addressLine2: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.ADDRESS_LINE_MAX_LENGTH,
          },
          landmark: {
            type: "string",
            nullable: true,
            maxLength: VALIDATION_LIMITS.LANDMARK_MAX_LENGTH,
          },
          city: {
            type: "string",
            minLength: VALIDATION_LIMITS.LOCALITY_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.LOCALITY_MAX_LENGTH,
          },
          state: {
            type: "string",
            minLength: VALIDATION_LIMITS.LOCALITY_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.LOCALITY_MAX_LENGTH,
          },
          country: {
            type: "string",
            minLength: VALIDATION_LIMITS.COUNTRY_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.COUNTRY_MAX_LENGTH,
          },
          postalCode: {
            type: "string",
            minLength: VALIDATION_LIMITS.POSTAL_CODE_MIN_LENGTH,
            maxLength: VALIDATION_LIMITS.POSTAL_CODE_MAX_LENGTH,
          },
          isDefault: { type: "boolean" },
        },
      },
    },
  },
};

export function setupSwagger(app: Express): void {
  app.get("/api-docs.json", (_req, res) => {
    res.status(HTTP_STATUS.OK).json(swaggerDocument);
  });
  app.use(
    APP_CONSTANTS.SWAGGER_UI_PATH,
    swaggerUi.serve,
    swaggerUi.setup(swaggerDocument),
  );
}