import { Router } from "express";
import { PrismaClient } from "../../../generated/prisma";
import { UserController } from "./users.controller";
import { UserRepository } from "./users.repository";
import { UserService } from "./users.service";

export function createUsersRouter(prisma: PrismaClient) {
  const repository = new UserRepository(prisma);
  const service = new UserService(repository);
  const controller = new UserController(service);
  const router = Router();

  router.post("/", controller.create);
  router.post("/login", controller.login);
  router.get("/me", controller.getProfile);
  router.patch("/me", controller.updateProfile);
  router.get("/me/addresses", controller.getAddresses);
  router.post("/me/addresses", controller.createAddress);
  router.patch("/me/addresses/:addressId", controller.updateAddress);
  router.delete("/me/addresses/:addressId", controller.deleteAddress);
  router.get("/:id", controller.getProfile);
  router.patch("/:id", controller.updateProfile);

  return router;
}
