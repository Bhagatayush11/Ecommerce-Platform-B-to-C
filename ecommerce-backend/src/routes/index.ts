import { Router } from "express";
import { PrismaClient } from "../../generated/prisma";
import { createUsersRouter } from "../modules/users/users.routes";

export function createApiRouter(prisma: PrismaClient) {
  const router = Router();

  router.use("/users", createUsersRouter(prisma));

  return router;
}