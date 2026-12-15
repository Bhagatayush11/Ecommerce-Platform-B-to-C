import { PrismaClient } from "../generated/prisma/client"; 
import {
  PERMISSION_DESCRIPTIONS,
  PERMISSIONS,
  ROLES,
} from "../src/common/constants";

const prisma = new PrismaClient();

async function main() {
  const permissions = Object.values(PERMISSIONS);

  for (const key of permissions) {
    await prisma.permission.upsert({
      where: { key },
      update: {
        description: PERMISSION_DESCRIPTIONS[key],
      },
      create: {
        key,
        description: PERMISSION_DESCRIPTIONS[key],
      },
    });
  }

  const user = await prisma.role.upsert({
    where: { name: ROLES.USER },
    update: {},
    create: {
      name: ROLES.USER,
      description: "Default user account",
    },
  });

  const admin = await prisma.role.upsert({
    where: { name: ROLES.ADMIN },
    update: {},
    create: {
      name: ROLES.ADMIN,
      description: "Full administrative access",
    },
  });
  const allPermissions = await prisma.permission.findMany({
    where: { key: { in: permissions } },
  });

  const adminPermissionIds = allPermissions.map((p) => ({
    roleId: admin.id,
    permissionId: p.id,
  }));

  await prisma.rolePermission.createMany({
    data: adminPermissionIds,
    skipDuplicates: true,
  });
  const userPermissionKeys = [
    PERMISSIONS.PRODUCTS_READ,
  ];

  const userPermissions = allPermissions
    .filter((p) => userPermissionKeys.includes(p.key as typeof userPermissionKeys[number]))
    .map((p) => ({
      roleId: user.id,
      permissionId: p.id,
    }));

  await prisma.rolePermission.createMany({
    data: userPermissions,
    skipDuplicates: true,
  });

  console.log("Roles and permissions seeded successfully.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });