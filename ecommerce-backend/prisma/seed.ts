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

  const customer = await prisma.role.upsert({
    where: { name: ROLES.CUSTOMER },
    update: {},
    create: {
      name: ROLES.CUSTOMER,
      description: "Default shopping customer",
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


  const allPermissions = await prisma.permission.findMany();

  const adminPermissionIds = allPermissions.map((p) => ({
    roleId: admin.id,
    permissionId: p.id,
  }));

  await prisma.rolePermission.createMany({
    data: adminPermissionIds,
    skipDuplicates: true,
  });

  const customerPermissionKeys = [
    PERMISSIONS.PRODUCTS_READ,
  ];

  const customerPermissions = allPermissions
    .filter((p) => customerPermissionKeys.includes(
      p.key as typeof customerPermissionKeys[number],
    ))
    .map((p) => ({
      roleId: customer.id,
      permissionId: p.id,
    }));

  await prisma.rolePermission.createMany({
    data: customerPermissions,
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