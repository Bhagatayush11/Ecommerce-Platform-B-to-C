import { Express } from "express";
import { OpenAPIV3 } from "openapi-types";
import swaggerUi from "swagger-ui-express";
import { AddressType, UserStatus } from "../../generated/prisma";
import {
  APP_CONSTANTS,
  HTTP_STATUS,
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
  description: "ID of an address owned by the authenticated customer.",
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
  description: "Returns addresses belonging to the authenticated customer.",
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
    "Creates an address for the authenticated customer. Ownership always comes from the bearer token; `userId` is not accepted.",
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
    "Returns an address only when it belongs to the authenticated customer.",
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
    "Updates an address only when it belongs to the authenticated customer. Setting `isDefault` to true unsets the customer's previous default address.",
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
    "Deletes an address only when it belongs to the authenticated customer.",
  security: bearerSecurity,
  parameters: [addressIdParameterRef],
  responses: {
    "204": { description: "Address deleted." },
    "400": responseRef("BadRequest"),
    "401": responseRef("Unauthorized"),
    "404": responseRef("NotFound"),
    "500": responseRef("InternalServerError"),
  },
};

const alternateAddressDescription =
  "Alternate route for the corresponding `/users/addresses` endpoint.";

export const swaggerDocument: OpenAPIV3.Document = {
  openapi: "3.0.3",
  info: {
    title: "Ecommerce API",
    version: "1.0.0",
    description:
      "Authentication and customer profile/address endpoints for the ecommerce backend.",
  },
  servers: [{ url: "/api", description: "API base path" }],
  tags: [
    { name: "Auth", description: "Customer registration and token sessions." },
    { name: "Users", description: "Authenticated customer profile and addresses." },
    { name: "Categories", description: "Public and administrative category management." },
  ],
  paths: {
    "/auth/register": {
      post: {
        tags: ["Auth"],
        operationId: "registerCustomer",
        summary: "Register a customer",
        description:
          "Creates a customer account and returns access and refresh tokens.",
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
            description: "Customer registered.",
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
        operationId: "loginCustomer",
        summary: "Log in",
        description:
          "Authenticates with exactly one identifier: email or phone, plus password.",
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
            description: "Login successful.",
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
          "Rotates a valid refresh token. The previous token is revoked and cannot be reused.",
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
            description: "New access and refresh tokens.",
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
        operationId: "logoutCustomer",
        summary: "Log out",
        description: "Revokes the supplied refresh token.",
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
          "204": { description: "Refresh token revoked." },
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
        description: "Lists categories. Public requests receive active categories only; an authenticated category manager may include inactive categories.",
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
        description: "Creates a category. Requires the categories:manage permission.",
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
        description: "Returns an active category publicly. Category managers may retrieve inactive categories.",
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
        description: "Updates category fields. Requires the categories:manage permission.",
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
          "204": { description: "Category deleted." },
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
          "Returns the authenticated customer's profile, addresses, roles, and permissions.",
        security: bearerSecurity,
        responses: {
          "200": {
            description: "Complete customer profile.",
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
          "Updates the authenticated customer's editable profile fields. Roles and permissions cannot be changed here.",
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
            description: "Updated customer profile.",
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
    "/users/me/addresses": {
      get: {
        ...addressListOperation,
        operationId: "listMyAddressesAlternate",
        description: alternateAddressDescription,
      },
      post: {
        ...createAddressOperation,
        operationId: "createMyAddressAlternate",
        description: alternateAddressDescription,
      },
    },
    "/users/me/addresses/{addressId}": {
      get: {
        ...getAddressOperation,
        operationId: "getMyAddressAlternate",
        description: alternateAddressDescription,
      },
      patch: {
        ...updateAddressOperation,
        operationId: "updateMyAddressAlternate",
        description: alternateAddressDescription,
      },
      delete: {
        ...deleteAddressOperation,
        operationId: "deleteMyAddressAlternate",
        description: alternateAddressDescription,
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
        description: "The requested resource was not found or is not owned by the customer.",
        content: {
          "application/json": { schema: ref("ApiError") },
        },
      },
      Conflict: {
        description: "A customer with the supplied email or phone already exists.",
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
          name: { type: "string", maxLength: 50 },
          description: { type: "string", nullable: true, maxLength: 255 },
          permissions: {
            type: "array",
            items: ref("Permission"),
          },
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
        required: ["user", "accessToken", "refreshToken", "tokenType", "expiresIn"],
        properties: {
          user: ref("User"),
          accessToken: {
            type: "string",
            description: "Short-lived JWT access token.",
          },
          refreshToken: {
            type: "string",
            description: "Opaque refresh token; store securely.",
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
        required: ["refreshToken"],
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
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerDocument),
  );
}