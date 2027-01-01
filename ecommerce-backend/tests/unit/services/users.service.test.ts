import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AddressType,
  PrismaClient,
  UserStatus,
} from "../../../generated/prisma";
import { hashIdentifier } from "../../../src/common/utils/hash";
import { CACHE_KEYS } from "../../../src/common/constants/cache";
import { logger } from "../../../src/config/logger";
import { UserRepository } from "../../../src/modules/users/users.repository";
import { UserService } from "../../../src/modules/users/users.service";
import {
  CreateAddressInput,
  UpdateProfileInput,
} from "../../../src/modules/users/users.validation";
import {
  createAddressFixture,
  createAuthUserFixture,
  createUserFixture,
} from "../../setup/factories";

const prisma = new PrismaClient({
  datasourceUrl: "mysql://test:test@127.0.0.1:3306/ecommerce_test",
});
const invalidateCacheKeys = vi.hoisted(() => vi.fn());
vi.mock("../../../src/common/utils/cache", () => ({ invalidateCacheKeys }));

const repository = new UserRepository(prisma);
const service = new UserService(repository);

describe("UserService", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    invalidateCacheKeys.mockClear();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("creates users through the repository and returns a safe DTO", async () => {
    const user = createUserFixture();
    const create = vi.spyOn(repository, "create").mockResolvedValue(user);
    const data = {
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
      passwordHash: "hashed-password",
      emailHash: "hashed-email",
      phoneHash: "hashed-phone",
    };

    const result = await service.createUser(data);

    expect(create).toHaveBeenCalledWith(data);
    expect(result).toEqual(user);
    expect(result).not.toHaveProperty("passwordHash");
  });

  it("returns a complete profile with mapped roles and addresses", async () => {
    const user = createUserFixture();
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    const address = createAddressFixture();
    const completeUser = {
      ...user,
      addresses: [address],
      roles: [
        {
          userId: user.id,
          roleId: "user-role-id",
          assignedAt: user.createdAt,
          role: {
            id: "user-role-id",
            name: "USER",
            description: "User role",
            permissions: [
              {
                permission: {
                  id: "permission-id",
                  key: "orders:read",
                  description: "Read orders",
                },
              },
            ],
          },
        },
      ],
    };
    vi.spyOn(repository, "findCompleteById").mockResolvedValue(completeUser);

    const result = await service.getCompleteProfile(user.id);

    expect(result.addresses).toEqual([address]);
    expect(result.roles[0]).toMatchObject({
      role: {
        name: "USER",
        permissions: [{ key: "orders:read" }],
      },
    });
    expect(info).toHaveBeenCalledExactlyOnceWith(
      { event: "users.profile.fetched", userId: user.id },
      "User profile fetched successfully",
    );
  });

  it("throws not found when a profile does not exist", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    vi.spyOn(repository, "findById").mockResolvedValue(null);

    await expect(service.getProfile("missing-user")).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(info).not.toHaveBeenCalled();
  });

  it("derives unique active authorization context", async () => {
    vi.spyOn(repository, "findAuthorizationById").mockResolvedValue({
      id: "user-test-id",
      status: UserStatus.ACTIVE,
      roles: [
        {
          role: {
            name: "USER",
            permissions: [
              { permission: { key: "orders:read" } },
              { permission: { key: "orders:read" } },
            ],
          },
        },
        {
          role: {
            name: "ADMIN",
            permissions: [{ permission: { key: "users:read" } }],
          },
        },
      ],
    });

    await expect(
      service.getAuthorizationContext("user-test-id"),
    ).resolves.toEqual({
      id: "user-test-id",
      roles: ["USER", "ADMIN"],
      permissions: ["orders:read", "users:read"],
    });
  });

  it("rejects authorization context for missing or inactive users", async () => {
    const findAuthorization = vi.spyOn(
      repository,
      "findAuthorizationById",
    );
    findAuthorization.mockResolvedValue(null);
    await expect(
      service.getAuthorizationContext("missing-user"),
    ).rejects.toMatchObject({ statusCode: 401 });

    findAuthorization.mockResolvedValue({
      id: "user-test-id",
      status: UserStatus.INACTIVE,
      roles: [],
    });
    await expect(
      service.getAuthorizationContext("user-test-id"),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it("finds users by ID, email, and phone and passes through auth lookup", async () => {
    const user = createUserFixture();
    vi.spyOn(repository, "findById").mockResolvedValue(user);
    vi.spyOn(repository, "findByEmail").mockResolvedValue(user);
    vi.spyOn(repository, "findByPhone").mockResolvedValue(user);
    vi.spyOn(repository, "findForAuth").mockResolvedValue(
      createAuthUserFixture(),
    );

    await expect(service.findById(user.id)).resolves.toEqual(user);
    await expect(service.findByEmail(user.email)).resolves.toEqual(user);
    await expect(service.findByPhone(user.phone ?? "")).resolves.toEqual(user);
    await expect(
      service.findForAuth({ email: user.email }),
    ).resolves.toHaveProperty("passwordHash", "stored-password-hash");
  });

  it("returns null when the user lookup misses", async () => {
    vi.spyOn(repository, "findByEmail").mockResolvedValue(null);
    vi.spyOn(repository, "findByPhone").mockResolvedValue(null);

    await expect(service.findByEmail("missing@example.test")).resolves.toBeNull();
    await expect(service.findByPhone("+15550000000")).resolves.toBeNull();
  });

  it("updates profile data and hashes a changed phone number", async () => {
    const user = createUserFixture();
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    const changedPhone = "+15557654321";
    const updateData: UpdateProfileInput = {
      firstName: "Updated",
      phone: changedPhone,
    };
    vi.spyOn(repository, "findById").mockResolvedValue(user);
    const update = vi.spyOn(repository, "updateProfile").mockResolvedValue({
      ...user,
      ...updateData,
    });

    const result = await service.updateProfile(user.id, updateData);

    expect(update).toHaveBeenCalledWith(
      user.id,
      expect.objectContaining({
        firstName: "Updated",
        phone: changedPhone,
        phoneHash: hashIdentifier(changedPhone),
        phoneVerified: false,
        phoneVerifiedAt: null,
      }),
    );
    expect(result.firstName).toBe("Updated");
    expect(invalidateCacheKeys).toHaveBeenCalledWith(
      CACHE_KEYS.users.profile(user.id),
    );
    expect(info).toHaveBeenCalledExactlyOnceWith(
      {
        event: "users.phone.changed",
        userId: user.id,
        phoneChanged: true,
      },
      "User profile updated successfully",
    );
  });

  it("updates account status only for an existing user", async () => {
    const user = createUserFixture();
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    vi.spyOn(repository, "findById").mockResolvedValue(user);
    const updateStatus = vi
      .spyOn(repository, "updateStatus")
      .mockResolvedValue({ ...user, status: UserStatus.INACTIVE });

    await expect(
      service.updateStatus(user.id, UserStatus.INACTIVE),
    ).resolves.toMatchObject({ status: UserStatus.INACTIVE });
    expect(updateStatus).toHaveBeenCalledWith(user.id, UserStatus.INACTIVE);
    expect(info).toHaveBeenCalledExactlyOnceWith(
      {
        event: "users.status.updated",
        userId: user.id,
        status: UserStatus.INACTIVE,
      },
      "User account status updated successfully",
    );

    info.mockClear();
    vi.spyOn(repository, "findById").mockResolvedValue(null);
    await expect(
      service.updateStatus("missing-user", UserStatus.INACTIVE),
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(info).not.toHaveBeenCalled();
  });

  it("lists and retrieves only the requested user's addresses", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    const address = createAddressFixture();
    const findAddresses = vi
      .spyOn(repository, "findAddressesByUserId")
      .mockResolvedValue([address]);
    const findAddress = vi
      .spyOn(repository, "findAddressById")
      .mockResolvedValue(address);

    await expect(service.getAddresses("user-test-id")).resolves.toEqual([
      address,
    ]);
    await expect(
      service.getAddress("user-test-id", address.id),
    ).resolves.toEqual(address);
    expect(findAddresses).toHaveBeenCalledWith("user-test-id");
    expect(findAddress).toHaveBeenCalledWith(address.id, "user-test-id");
    expect(info).toHaveBeenNthCalledWith(
      1,
      {
        event: "users.addresses.fetched",
        userId: "user-test-id",
        count: 1,
      },
      "User addresses fetched successfully",
    );
    expect(info).toHaveBeenNthCalledWith(
      2,
      {
        event: "users.address.fetched",
        userId: "user-test-id",
        addressId: address.id,
      },
      "User address fetched successfully",
    );
  });

  it("rejects address access when the address is not owned by the user", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    vi.spyOn(repository, "findAddressById").mockResolvedValue(null);

    await expect(
      service.getAddress("other-user-id", "address-id"),
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(info).not.toHaveBeenCalled();
  });

  it("creates addresses for the authenticated user", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    const address = createAddressFixture();
    const input: CreateAddressInput = {
      type: AddressType.HOME,
      fullName: address.fullName,
      phone: address.phone,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2,
      landmark: address.landmark,
      city: address.city,
      state: address.state,
      country: address.country,
      postalCode: address.postalCode,
      isDefault: true,
    };
    const create = vi
      .spyOn(repository, "createAddress")
      .mockResolvedValue({ ...address, isDefault: true });

    await expect(
      service.createAddress("authenticated-user-id", input),
    ).resolves.toMatchObject({ id: address.id, isDefault: true });
    expect(create).toHaveBeenCalledWith("authenticated-user-id", input);
    expect(info).toHaveBeenCalledExactlyOnceWith(
      {
        event: "users.address.created",
        userId: "authenticated-user-id",
        addressId: address.id,
        isDefault: true,
      },
      "User address added successfully",
    );
  });

  it("updates an owned address and rejects missing addresses", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    const address = createAddressFixture();
    const findAddress = vi
      .spyOn(repository, "findAddressById")
      .mockResolvedValue(address);
    const update = vi
      .spyOn(repository, "updateAddress")
      .mockResolvedValue({ ...address, city: "Updated City" });

    await expect(
      service.updateAddress("user-test-id", address.id, {
        city: "Updated City",
      }),
    ).resolves.toMatchObject({ city: "Updated City" });
    expect(invalidateCacheKeys).toHaveBeenCalledWith(
      CACHE_KEYS.users.profile("user-test-id"),
    );
    expect(findAddress).toHaveBeenCalledWith(address.id, "user-test-id");
    expect(update).toHaveBeenCalledWith(address.id, "user-test-id", {
      city: "Updated City",
    });
    expect(info).toHaveBeenCalledExactlyOnceWith(
      {
        event: "users.address.updated",
        userId: "user-test-id",
        addressId: address.id,
        defaultChanged: false,
      },
      "User address updated successfully",
    );

    info.mockClear();
    findAddress.mockResolvedValue(null);
    await expect(
      service.updateAddress("other-user-id", address.id, {
        city: "Changed City",
      }),
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(info).not.toHaveBeenCalled();
  });

  it("deletes only an owned address and reports missing records", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});
    const deleteAddress = vi
      .spyOn(repository, "deleteAddress")
      .mockResolvedValue({ count: 1 });
    await expect(
      service.deleteAddress("user-test-id", "address-id"),
    ).resolves.toBeUndefined();
    expect(deleteAddress).toHaveBeenCalledWith("address-id", "user-test-id");
    expect(info).toHaveBeenCalledExactlyOnceWith(
      {
        event: "users.address.deleted",
        userId: "user-test-id",
        addressId: "address-id",
      },
      "User address deleted successfully",
    );

    info.mockClear();
    deleteAddress.mockResolvedValue({ count: 0 });
    await expect(
      service.deleteAddress("other-user-id", "address-id"),
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(info).not.toHaveBeenCalled();

    deleteAddress.mockRejectedValue(new Error("Database unavailable"));
    await expect(
      service.deleteAddress("user-test-id", "address-id"),
    ).rejects.toThrow("Database unavailable");
    expect(info).not.toHaveBeenCalled();
  });
});
