import { Express } from "express";
import { OpenAPIV3 } from "openapi-types";
import swaggerUi from "swagger-ui-express";
import { APP_CONSTANTS, HTTP_STATUS } from "../common/constants";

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
  schema: { type: "string", minLength: 1, maxLength: 30 },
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
          type: "HOME",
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

const legacyAddressDescription =
  "Legacy route retained for compatibility. Prefer the corresponding `/users/addresses` endpoint.";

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
        operationId: "listMyAddressesLegacy",
        deprecated: true,
        description: legacyAddressDescription,
      },
      post: {
        ...createAddressOperation,
        operationId: "createMyAddressLegacy",
        deprecated: true,
        description: legacyAddressDescription,
      },
    },
    "/users/me/addresses/{addressId}": {
      get: {
        ...getAddressOperation,
        operationId: "getMyAddressLegacy",
        deprecated: true,
        description: legacyAddressDescription,
      },
      patch: {
        ...updateAddressOperation,
        operationId: "updateMyAddressLegacy",
        deprecated: true,
        description: legacyAddressDescription,
      },
      delete: {
        ...deleteAddressOperation,
        operationId: "deleteMyAddressLegacy",
        deprecated: true,
        description: legacyAddressDescription,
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
        enum: ["ACTIVE", "INACTIVE", "DELETED"],
      },
      AddressType: {
        type: "string",
        enum: ["HOME", "WORK", "OTHER"],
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
          id: { type: "string", maxLength: 30 },
          firstName: { type: "string", maxLength: 100 },
          lastName: { type: "string", nullable: true, maxLength: 100 },
          email: { type: "string", format: "email", maxLength: 191 },
          phone: { type: "string", nullable: true, maxLength: 20 },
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
            maxLength: 500,
          },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      Permission: {
        type: "object",
        required: ["id", "key", "description"],
        properties: {
          id: { type: "string", maxLength: 30 },
          key: { type: "string", maxLength: 100 },
          description: { type: "string", nullable: true, maxLength: 255 },
        },
      },
      Role: {
        type: "object",
        required: ["id", "name", "description", "permissions"],
        properties: {
          id: { type: "string", maxLength: 30 },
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
          userId: { type: "string", maxLength: 30 },
          roleId: { type: "string", maxLength: 30 },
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
          id: { type: "string", maxLength: 30 },
          type: ref("AddressType"),
          fullName: { type: "string", maxLength: 150 },
          phone: { type: "string", maxLength: 20 },
          addressLine1: { type: "string", maxLength: 255 },
          addressLine2: { type: "string", nullable: true, maxLength: 255 },
          landmark: { type: "string", nullable: true, maxLength: 150 },
          city: { type: "string", maxLength: 100 },
          state: { type: "string", maxLength: 100 },
          country: { type: "string", maxLength: 100 },
          postalCode: { type: "string", maxLength: 20 },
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
          firstName: { type: "string", minLength: 2, maxLength: 100 },
          lastName: {
            type: "string",
            nullable: true,
            maxLength: 100,
          },
          email: {
            type: "string",
            format: "email",
            maxLength: 191,
            description: "Normalized to lowercase.",
          },
          phone: {
            type: "string",
            nullable: true,
            minLength: 10,
            maxLength: 20,
          },
          password: {
            type: "string",
            format: "password",
            minLength: 8,
            maxLength: 255,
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
              email: { type: "string", format: "email", maxLength: 191 },
              password: {
                type: "string",
                format: "password",
                minLength: 1,
                maxLength: 255,
              },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["phone", "password"],
            properties: {
              phone: { type: "string", minLength: 10, maxLength: 20 },
              password: {
                type: "string",
                format: "password",
                minLength: 1,
                maxLength: 255,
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
          refreshToken: { type: "string", minLength: 1, maxLength: 255 },
        },
      },
      UpdateProfileRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          firstName: { type: "string", minLength: 2, maxLength: 100 },
          lastName: { type: "string", nullable: true, maxLength: 100 },
          phone: {
            type: "string",
            nullable: true,
            minLength: 10,
            maxLength: 20,
          },
          avatarUrl: {
            type: "string",
            format: "uri",
            nullable: true,
            maxLength: 500,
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
            default: "HOME",
          },
          fullName: { type: "string", minLength: 2, maxLength: 150 },
          phone: { type: "string", minLength: 10, maxLength: 20 },
          addressLine1: { type: "string", minLength: 5, maxLength: 255 },
          addressLine2: {
            type: "string",
            nullable: true,
            maxLength: 255,
          },
          landmark: { type: "string", nullable: true, maxLength: 150 },
          city: { type: "string", minLength: 2, maxLength: 100 },
          state: { type: "string", minLength: 2, maxLength: 100 },
          country: {
            type: "string",
            minLength: 2,
            maxLength: 100,
            default: APP_CONSTANTS.DEFAULT_COUNTRY,
          },
          postalCode: { type: "string", minLength: 4, maxLength: 20 },
          isDefault: { type: "boolean", default: false },
        },
      },
      UpdateAddressRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          type: ref("AddressType"),
          fullName: { type: "string", minLength: 2, maxLength: 150 },
          phone: { type: "string", minLength: 10, maxLength: 20 },
          addressLine1: { type: "string", minLength: 5, maxLength: 255 },
          addressLine2: {
            type: "string",
            nullable: true,
            maxLength: 255,
          },
          landmark: { type: "string", nullable: true, maxLength: 255 },
          city: { type: "string", minLength: 2, maxLength: 100 },
          state: { type: "string", minLength: 2, maxLength: 100 },
          country: { type: "string", minLength: 2, maxLength: 100 },
          postalCode: { type: "string", minLength: 4, maxLength: 20 },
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