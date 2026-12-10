import { Router } from "express";
import { PrismaClient } from "../../../generated/prisma";
import { AuthRepository } from "../auth/auth.repository";
import { AuthController } from "../auth/auth.controller";
import { AuthService } from "../auth/auth.service";

export function createUsersRouter(prisma: PrismaClient) {
  const controller = new AuthController(
    new AuthService(new AuthRepository(prisma)),
  );
  const router = Router();

  router.post("/", controller.register);
  router.post("/login", controller.login);
  return router;
}
