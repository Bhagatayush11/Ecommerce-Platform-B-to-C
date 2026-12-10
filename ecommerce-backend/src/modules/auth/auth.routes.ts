import { Router } from "express";
import { PrismaClient } from "../../../generated/prisma";
import { validateBody } from "../../common/middleware/validate";
import { AuthRepository } from "./auth.repository";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import {
  loginSchema,
  logoutSchema,
  refreshTokenSchema,
  registerSchema,
} from "./auth.validation";
import { UserRepository } from "../users/users.repository";
import { UserService } from "../users/users.service";

export function createAuthRouter(prisma: PrismaClient) {
  const users = new UserService(new UserRepository(prisma));
  const controller = new AuthController(
    new AuthService(users, new AuthRepository(prisma)),
  );
  const router = Router();

  router.post("/register", validateBody(registerSchema), controller.register);
  router.post("/login", validateBody(loginSchema), controller.login);
  router.post(
    "/refresh",
    validateBody(refreshTokenSchema),
    controller.refresh,
  );
  router.post("/logout", validateBody(logoutSchema), controller.logout);

  return router;
}