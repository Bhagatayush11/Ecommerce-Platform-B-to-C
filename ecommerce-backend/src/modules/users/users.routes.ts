import { Router } from "express";
import { PrismaClient } from "../../../generated/prisma";
import { createAuthenticateMiddleware } from "../../common/middleware/authenticate";
import { UserController } from "./users.controller";
import { UserRepository } from "./users.repository";
import { UserService } from "./users.service";

export function createUsersRouter(prisma: PrismaClient) {
  const users = new UserService(new UserRepository(prisma));
  const controller = new UserController(users);
  const router = Router();

  router.use(
    createAuthenticateMiddleware((userId) =>
      users.getAuthorizationContext(userId),
    ),
  );
  router.get("/me", controller.getProfile);
  router.patch("/me", controller.updateProfile);
  router.get("/me/addresses", controller.getAddresses);
  router.post("/me/addresses", controller.createAddress);
  router.patch("/me/addresses/:addressId", controller.updateAddress);
  router.delete("/me/addresses/:addressId", controller.deleteAddress);

  return router;
}