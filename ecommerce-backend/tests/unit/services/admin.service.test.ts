import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserStatus } from "../../../generated/prisma";
import { CACHE_KEYS, ROLES } from "../../../src/common/constants";
import { logger } from "../../../src/config/logger";
import { AdminRepository } from "../../../src/modules/admin/admin.repository";
import { AdminService } from "../../../src/modules/admin/admin.service";
import { listUsersSchema } from "../../../src/modules/admin/admin.validation";

const invalidateCacheKeys = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock("../../../src/common/utils/cache", () => ({ invalidateCacheKeys }));

type AdminRecord = NonNullable<
  Awaited<ReturnType<AdminRepository["findAdminById"]>>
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
    findUsers: vi.fn<AdminRepository["findUsers"]>(),
    update: vi.fn<AdminRepository["update"]>(),
    updateStatus: vi.fn<AdminRepository["updateStatus"]>(),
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
    const findUser = vi.spyOn(admins, "findUserById").mockResolvedValue(record);

    await expect(service.getUserById(record.id)).resolves.toMatchObject({
      id: record.id,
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
});
