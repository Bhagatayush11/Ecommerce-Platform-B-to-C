import { PrismaClient } from "../generated/prisma/client";
import {
  PERMISSION_DESCRIPTIONS,
  PERMISSIONS,
  ROLES,
} from "../src/common/constants";
import { hashIdentifier, hashPassword } from "../src/common/utils/hash";
import { env } from "../src/config/env";
import { logger } from "../src/config/logger";

async function main(): Promise<void> {
  const databaseUrl = env.DATABASE_URL;
  const email = env.BOOTSTRAP_ADMIN_EMAIL;
  const password = env.BOOTSTRAP_ADMIN_PASSWORD;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to bootstrap an admin account");
  }
  if (!email || !password) {
    throw new Error(
      "Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD in .env",
    );
  }

  const prisma = new PrismaClient({ datasourceUrl: databaseUrl });

  try {
    const result = await prisma.$transaction(async (tx) => {
      for (const key of Object.values(PERMISSIONS)) {
        await tx.permission.upsert({
          where: { key },
          update: { description: PERMISSION_DESCRIPTIONS[key] },
          create: {
            key,
            description: PERMISSION_DESCRIPTIONS[key],
          },
        });
      }

      const adminRole = await tx.role.upsert({
        where: { name: ROLES.ADMIN },
        update: {},
        create: {
          name: ROLES.ADMIN,
          description: "Full administrative access",
        },
      });
      const allPermissions = await tx.permission.findMany({
        where: { key: { in: Object.values(PERMISSIONS) } },
        select: { id: true },
      });
      await tx.rolePermission.createMany({
        data: allPermissions.map(({ id }) => ({
          roleId: adminRole.id,
          permissionId: id,
        })),
        skipDuplicates: true,
      });

      const existingAdmins = await tx.user.findMany({
        where: { roles: { some: { roleId: adminRole.id } } },
        select: { id: true, email: true },
        take: 2,
      });
      if (existingAdmins.length > 0) {
        if (
          existingAdmins.length === 1 &&
          existingAdmins[0].email === email
        ) {
          return {
            userId: existingAdmins[0].id,
            outcome: "already-configured",
            permissionCount: allPermissions.length,
          };
        }
        throw new Error(
          "An ADMIN account already exists; bootstrap will not create or alter another account",
        );
      }

      const existingUser = await tx.user.findUnique({
        where: { email },
        select: { id: true },
      });
      const user =
        existingUser ??
        (await tx.user.create({
          data: {
            firstName: "Admin",
            lastName: null,
            email,
            passwordHash: await hashPassword(password),
            emailHash: hashIdentifier(email),
            phone: null,
            phoneHash: "",
          },
          select: { id: true },
        }));

      await tx.userRole.upsert({
        where: {
          userId_roleId: {
            userId: user.id,
            roleId: adminRole.id,
          },
        },
        update: {},
        create: {
          userId: user.id,
          roleId: adminRole.id,
        },
      });

      return {
        userId: user.id,
        outcome: existingUser ? "promoted" : "created",
        permissionCount: allPermissions.length,
      };
    });

    logger.info(
      {
        event: "admin.bootstrap.succeeded",
        userId: result.userId,
        outcome: result.outcome,
        permissionCount: result.permissionCount,
      },
      result.outcome === "created"
        ? "Admin account created and granted all permissions"
        : result.outcome === "promoted"
          ? "Existing account promoted to admin and granted all permissions"
          : "The configured admin account is already provisioned",
    );
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error: unknown) => {
  logger.error(
    {
      event: "admin.bootstrap.failed",
      errorType: error instanceof Error ? error.name : "UnknownError",
    },
    "Admin bootstrap failed; check database connectivity and configuration",
  );
  process.exitCode = 1;
});
