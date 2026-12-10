import { Router } from "express";
import { PrismaClient } from "../../../generated/prisma";
import { AuthRepository } from "./auth.repository";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";

export function createAuthRouter(prisma: PrismaClient) {
  const controller = new AuthController(
    new AuthService(new AuthRepository(prisma)),
  );
  const router = Router();

  router.post("/register", controller.register);
  router.post("/login", controller.login);

  return router;
}