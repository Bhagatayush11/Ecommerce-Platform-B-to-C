import { PrismaClient } from "../../generated/prisma";
import { env } from "./env";

const datasourceUrl =
  env.NODE_ENV === "test"
    ? env.TEST_DATABASE_URL ?? ""
    : env.DATABASE_URL;

export const prisma = new PrismaClient({ datasourceUrl });