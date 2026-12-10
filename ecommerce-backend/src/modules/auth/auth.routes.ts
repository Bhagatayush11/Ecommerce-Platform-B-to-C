import { Router } from "express";
import { PrismaClient } from "../../../generated/prisma";
import { AuthRepository } from "./auth.repository";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { UserRepository } from "../users/users.repository";
import { UserService } from "../users/users.service";

export function createAuthRouter(prisma: PrismaClient) {
  const users = new UserService(new UserRepository(prisma));
  const controller = new AuthController(
    new AuthService(users, new AuthRepository(prisma)),
  );
  const router = Router();

  router.post("/register", controller.register);
  router.post("/login", controller.login);
  router.post("/refresh", controller.refresh);
  router.post("/logout", controller.logout);

  return router;
}