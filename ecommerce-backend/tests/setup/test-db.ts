import { existsSync, readFileSync } from "node:fs";
import { parse } from "dotenv";
import { PrismaClient } from "../../generated/prisma";

function readDevelopmentDatabaseUrl(): string | undefined {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  if (!existsSync(".env")) {
    return undefined;
  }
  return parse(readFileSync(".env")).DATABASE_URL;
}

function getDatabaseIdentity(databaseUrl: string) {
  const parsed = new URL(databaseUrl);
  if (parsed.protocol !== "mysql:") {
    throw new Error("API tests require a MySQL TEST_DATABASE_URL");
  }

  const database = decodeURIComponent(parsed.pathname.replace(/^\/+/, ""));
  return {
    database,
    identity: `${parsed.protocol}//${parsed.hostname}:${parsed.port}/${database}`,
  };
}

function validateTestDatabaseUrl(): string | null {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  if (!databaseUrl) {
    return null;
  }

  const testDatabase = getDatabaseIdentity(databaseUrl);
  const testDatabaseName = testDatabase.database.toLowerCase();
  if (
    !testDatabaseName.endsWith("_test") &&
    !testDatabaseName.endsWith("-test")
  ) {
    throw new Error(
      "TEST_DATABASE_URL must target a separate MySQL database ending in _test or -test",
    );
  }

  const developmentUrl = readDevelopmentDatabaseUrl();
  if (
    developmentUrl &&
    getDatabaseIdentity(developmentUrl).identity === testDatabase.identity
  ) {
    throw new Error(
      "TEST_DATABASE_URL must not point to the development database",
    );
  }

  return databaseUrl;
}

export const testDatabaseUrl = validateTestDatabaseUrl();
if (!testDatabaseUrl) {
  console.info(
    "Skipping Auth/Users API tests: set TEST_DATABASE_URL to an isolated MySQL database ending in _test.",
  );
}
export const testPrisma = testDatabaseUrl
  ? new PrismaClient({
      datasourceUrl: testDatabaseUrl,
      log: ["error"],
    })
  : null;