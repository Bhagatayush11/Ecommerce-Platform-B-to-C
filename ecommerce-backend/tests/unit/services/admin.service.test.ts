import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserStatus } from "../../../generated/prisma";
import { CACHE_KEYS, ROLES } from "../../../src/common/constants";
import { logger } from "../../../src/config/logger";
import { AdminRepository } from "../../../src/modules/admin/admin.repository";
import { AdminService } from "../../../src/modules/admin/admin.service";
import { listUsersSchema } from "../../../src/modules/admin/admin.validation";
import { verifyPassword } from "../../../src/common/utils/hash";

const invalidateCacheKeys = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock("../../../src/common/utils/cache", () => ({ invalidateCacheKeys }));

type AdminRecord = NonNullable<
  Awaited<ReturnType<AdminRepository["findAdminById"]>>
>;
type AdminDetailsRecord = NonNullable<
  Awaited<ReturnType<AdminRepository["findUserDetailsById"]>>
>;

const fixtureDate = new Date("2026-12-15T00:00:00.000Z");

function account(
  id: string,
  status: UserStatus = UserStatus.ACTIVE,
  roleName: string = ROLES.ADMIN,
): AdminRecord {
  return {
    id,
    firstName: "Account",
    lastName: "Test",
    email: `${id}@example.test`,
    phone: null,
    status,
    emailVerifiedAt: null,
    phoneVerifiedAt: null,
    avatarUrl: null,
    createdAt: fixtureDate,
    updatedAt: fixtureDate,
    roles: [
      {
        assignedAt: fixtureDate,
        role: {
          id: "role-id",
          name: roleName,
          description: "Admin role",
          permissions: [],
        },
      },
    ],
  };
}

function repositoryMock() {
  return {
    findAdminById: vi.fn<AdminRepository["findAdminById"]>(),
    findUserById: vi.fn<AdminRepository["findUserById"]>(),
    findUserDetailsById: vi.fn<AdminRepository["findUserDetailsById"]>(),
    findUsers: vi.fn<AdminRepository["findUsers"]>(),
    createUser: vi.fn<AdminRepository["createUser"]>(),
    updateUser: vi.fn<AdminRepository["updateUser"]>(),
    update: vi.fn<AdminRepository["update"]>(),
    updateStatus: vi.fn<AdminRepository["updateStatus"]>(),
    deleteUser: vi.fn<AdminRepository["deleteUser"]>(),
    countActiveAdmins: vi.fn<AdminRepository["countActiveAdmins"]>(),
  } as unknown as AdminRepository;
}

describe("AdminService", () => {
  let admins: AdminRepository;
  let service: AdminService;

  beforeEach(() => {
    vi.restoreAllMocks();
    invalidateCacheKeys.mockClear();
    admins = repositoryMock();
    service = new AdminService(admins);
  });

  it("gets the authenticated admin profile without sensitive fields", async () => {
    const record = account("admin-id");
    vi.spyOn(admins, "findAdminById").mockResolvedValue(record);
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});

    const result = await service.getProfile(record.id);

    expect(result.id).toBe(record.id);
    expect(result.roles[0].role.name).toBe(ROLES.ADMIN);
    expect(result).not.toHaveProperty("passwordHash");
    expect(info).toHaveBeenCalledWith(
      { event: "admin.profile.fetched", adminId: record.id },
      "Admin profile fetched successfully",
    );
  });

  it("updates the authenticated admin profile and invalidates cached profile data", async () => {
    const record = account("admin-id");
    const updated = { ...record, firstName: "Updated" };
    vi.spyOn(admins, "findAdminById").mockResolvedValue(record);
    vi.spyOn(admins, "update").mockResolvedValue(updated);

    await expect(
      service.updateProfile(record.id, { firstName: "Updated" }),
    ).resolves.toMatchObject({ firstName: "Updated" });

    expect(admins.update).toHaveBeenCalledWith(record.id, {
      firstName: "Updated",
    });
    expect(invalidateCacheKeys).toHaveBeenCalledWith(
      CACHE_KEYS.users.profile(record.id),
    );
  });

  it("returns paginated user accounts", async () => {
    const record = account("user-id", UserStatus.ACTIVE, ROLES.USER);
    vi.spyOn(admins, "findUsers").mockResolvedValue({
      data: [record],
      total: 21,
    });

    const result = await service.listUsers(
      listUsersSchema.parse({ page: "2", limit: "10", search: "user" }),
    );

    expect(admins.findUsers).toHaveBeenCalledWith({
      page: 2,
      limit: 10,
      search: "user",
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    expect(result.data[0].id).toBe(record.id);
    expect(result.pagination).toEqual({
      page: 2,
      limit: 10,
      total: 21,
      totalPages: 3,
    });
  });

  it("gets a user by ID and reports a missing user", async () => {
    const record = account("user-id", UserStatus.ACTIVE, ROLES.USER);
    const details: AdminDetailsRecord = { ...record, addresses: [] };
    const findUser = vi
      .spyOn(admins, "findUserDetailsById")
      .mockResolvedValue(details);

    await expect(service.getUserById(record.id)).resolves.toMatchObject({
      id: record.id,
      addresses: [],
    });

    findUser.mockResolvedValue(null);
    await expect(service.getUserById("missing-user")).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it("updates user status and invalidates cached profile data", async () => {
    const record = account("user-id", UserStatus.ACTIVE, ROLES.USER);
    const inactive = account("user-id", UserStatus.INACTIVE, ROLES.USER);
    vi.spyOn(admins, "findUserById").mockResolvedValue(record);
    vi.spyOn(admins, "updateStatus").mockResolvedValue(inactive);

    await expect(
      service.updateUserStatus(
        record.id,
        { status: UserStatus.INACTIVE },
        "admin-id",
      ),
    ).resolves.toMatchObject({ status: UserStatus.INACTIVE });

    expect(admins.updateStatus).toHaveBeenCalledWith(
      record.id,
      UserStatus.INACTIVE,
    );
    expect(invalidateCacheKeys).toHaveBeenCalledWith(
      CACHE_KEYS.users.profile(record.id),
    );
  });

  it("creates a user with a hashed password and safe response data", async () => {
    const record = account("created-user", UserStatus.ACTIVE, ROLES.USER);
    vi.spyOn(admins, "createUser").mockResolvedValue(record);

    const result = await service.createUser(
      {
        firstName: "New",
        email: "new@example.test",
        password: "A-strong-test-password",
        role: ROLES.USER,
      },
      "admin-id",
    );

    const createData = vi.mocked(admins.createUser).mock.calls[0][0];
    expect(await verifyPassword("A-strong-test-password", createData.passwordHash))
      .toBe(true);
    expect(result).not.toHaveProperty("passwordHash");
    expect(createData.emailHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("prevents an admin from changing their own role", async () => {
    const record = account("admin-id");
    vi.spyOn(admins, "findUserById").mockResolvedValue(record);

    await expect(
      service.updateUser(
        record.id,
        { role: ROLES.USER },
        record.id,
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(admins.updateUser).not.toHaveBeenCalled();
  });

  it("prevents deactivating the last active admin", async () => {
    const record = account("only-admin");
    vi.spyOn(admins, "findUserById").mockResolvedValue(record);
    vi.spyOn(admins, "countActiveAdmins").mockResolvedValue(1);

    await expect(
      service.updateUserStatus(
        record.id,
        { status: UserStatus.INACTIVE },
        "another-admin",
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(admins.updateStatus).not.toHaveBeenCalled();
  });

  it("soft-deletes users and invalidates their cached profile", async () => {
    const active = account("user-id", UserStatus.ACTIVE, ROLES.USER);
    const deleted = account("user-id", UserStatus.DELETED, ROLES.USER);
    vi.spyOn(admins, "findUserById").mockResolvedValue(active);
    vi.spyOn(admins, "deleteUser").mockResolvedValue(deleted);

    await expect(
      service.deleteUser(active.id, "admin-id"),
    ).resolves.toMatchObject({ status: UserStatus.DELETED });
    expect(invalidateCacheKeys).toHaveBeenCalledWith(
      CACHE_KEYS.users.profile(active.id),
    );
  });
});
