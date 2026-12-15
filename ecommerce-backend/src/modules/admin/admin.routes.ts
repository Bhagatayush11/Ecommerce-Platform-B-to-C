import { Router } from "express";
import { PrismaClient } from "../../../generated/prisma";
import { PERMISSIONS, ROLES } from "../../common/constants";
import { createAuthenticateMiddleware } from "../../common/middleware/authenticate";
import {
  authorize,
  authorizeRole,
} from "../../common/middleware/authorize";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../common/middleware/validate";
import { UserRepository } from "../users/users.repository";
import { UserService } from "../users/users.service";
import { AdminController } from "./admin.controller";
import { AdminRepository } from "./admin.repository";
import { AdminService } from "./admin.service";
import {
  adminParamsSchema,
  listUsersSchema,
  updateAdminProfileSchema,
  updateStatusSchema,
} from "./admin.validation";

export function createAdminRouter(prisma: PrismaClient) {
  const users = new UserService(new UserRepository(prisma));
  const controller = new AdminController(
    new AdminService(new AdminRepository(prisma)),
  );
  const router = Router();

  router.use(
    createAuthenticateMiddleware((userId) =>
      users.getAuthorizationContext(userId),
    ),
    authorizeRole(ROLES.ADMIN),
  );

  router.get(
    "/me",
    authorize(PERMISSIONS.USERS_READ),
    controller.getProfile,
  );
  router.patch(
    "/me",
    authorize(PERMISSIONS.USERS_UPDATE),
    validateBody(updateAdminProfileSchema),
    controller.updateProfile,
  );

  router.get(
    "/users",
    authorize(PERMISSIONS.USERS_READ),
    validateQuery(listUsersSchema),
    controller.listUsers,
  );
  router.get(
    "/users/:id",
    authorize(PERMISSIONS.USERS_READ),
    validateParams(adminParamsSchema),
    controller.getUserById,
  );
  router.patch(
    "/users/:id/status",
    authorize(PERMISSIONS.USERS_UPDATE),
    validateParams(adminParamsSchema),
    validateBody(updateStatusSchema),
    controller.updateUserStatus,
  );

  return router;
}
