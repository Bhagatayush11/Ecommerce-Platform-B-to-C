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
  createUserSchema,
  updateAdminProfileSchema,
  updateStatusSchema,
  updateUserSchema,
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
  router.post(
    "/users",
    authorize(PERMISSIONS.USERS_CREATE),
    validateBody(createUserSchema),
    controller.createUser,
  );
  router.get(
    "/users/:id",
    authorize(PERMISSIONS.USERS_READ),
    validateParams(adminParamsSchema),
    controller.getUserById,
  );
  router.patch(
    "/users/:id",
    authorize(PERMISSIONS.USERS_UPDATE),
    validateParams(adminParamsSchema),
    validateBody(updateUserSchema),
    controller.updateUser,
  );
  router.patch(
    "/users/:id/status",
    authorize(PERMISSIONS.USERS_UPDATE),
    validateParams(adminParamsSchema),
    validateBody(updateStatusSchema),
    controller.updateUserStatus,
  );
  router.delete(
    "/users/:id",
    authorize(PERMISSIONS.USERS_DELETE),
    validateParams(adminParamsSchema),
    controller.deleteUser,
  );

  return router;
}
