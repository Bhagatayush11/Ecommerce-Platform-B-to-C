import { PrismaClient } from "../../generated/prisma";
import { env } from "../../src/config/env";

export const testDatabaseUrl = env.TEST_DATABASE_URL ?? null;
export const testPrisma = testDatabaseUrl
  ? new PrismaClient({ datasourceUrl: testDatabaseUrl })
  : null;
