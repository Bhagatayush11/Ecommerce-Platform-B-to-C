import { Router } from "express";
import { PrismaClient } from "../../../generated/prisma";
import { createAuthenticateMiddleware } from "../../common/middleware/authenticate";
import {
  validateBody,
  validateParams,
} from "../../common/middleware/validate";
import { UserController } from "./users.controller";
import { UserRepository } from "./users.repository";
import { UserService } from "./users.service";
import {
  addressParamsSchema,
  createAddressSchema,
  updateAddressSchema,
  updateProfileSchema,
} from "./users.validation";

export function createUsersRouter(prisma: PrismaClient) {
  const users = new UserService(new UserRepository(prisma));
  const controller = new UserController(users);
  const router = Router();
  const validateAddressParams = validateParams(addressParamsSchema);

  router.use(
    createAuthenticateMiddleware((userId) =>
      users.getAuthorizationContext(userId),
    ),
  );
  router.get("/me", controller.getProfile);
  router.patch(
    "/me",
    validateBody(updateProfileSchema),
    controller.updateProfile,
  );

  router.post(
    "/addresses",
    validateBody(createAddressSchema),
    controller.createAddress,
  );
  router.get("/addresses", controller.getAddresses);
  router.get(
    "/addresses/:addressId",
    validateAddressParams,
    controller.getAddress,
  );
  router.patch(
    "/addresses/:addressId",
    validateAddressParams,
    validateBody(updateAddressSchema),
    controller.updateAddress,
  );
  router.delete(
    "/addresses/:addressId",
    validateAddressParams,
    controller.deleteAddress,
  );

  // Keep the existing paths working while clients migrate to /addresses.
  router.get("/me/addresses", controller.getAddresses);
  router.get(
    "/me/addresses/:addressId",
    validateAddressParams,
    controller.getAddress,
  );
  router.post(
    "/me/addresses",
    validateBody(createAddressSchema),
    controller.createAddress,
  );
  router.patch(
    "/me/addresses/:addressId",
    validateAddressParams,
    validateBody(updateAddressSchema),
    controller.updateAddress,
  );
  router.delete(
    "/me/addresses/:addressId",
    validateAddressParams,
    controller.deleteAddress,
  );

  return router;
}