import { NextFunction, Request, RequestHandler, Response, Router } from "express";
import { PrismaClient } from "../../../generated/prisma";
import { PERMISSIONS, ROLES } from "../../common/constants";
import { authorize, authorizeRole } from "../../common/middleware/authorize";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../common/middleware/validate";
import { createAuthenticateMiddleware } from "../../common/middleware/authenticate";
import { CategoryController } from "./categories.controller";
import { CategoryRepository } from "./categories.repository";
import { CategoryService } from "./categories.service";
import { UserRepository } from "../users/users.repository";
import { UserService } from "../users/users.service";
import {
  categoryParamsSchema,
  categorySlugParamsSchema,
  createCategorySchema,
  listCategoriesSchema,
  updateCategorySchema,
} from "./categories.validation";

function createOptionalAuthenticate(
  resolveUserContext: (userId: string) => Promise<{
    id: string;
    roles: string[];
    permissions: string[];
  }>,
): RequestHandler {
  const authenticateIfPresent = createAuthenticateMiddleware(resolveUserContext);
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.get("authorization")) {
      next();
      return;
    }
    authenticateIfPresent(req, res, next);
  };
}

export function createCategoriesRouter(prisma: PrismaClient) {
  const categories = new CategoryService(new CategoryRepository(prisma));
  const users = new UserService(new UserRepository(prisma));
  const controller = new CategoryController(categories);
  const router = Router();

  const optionalAuthenticate = createOptionalAuthenticate((userId) =>
    users.getAuthorizationContext(userId),
  );

  router.post(
    "/",
    createAuthenticateMiddleware((userId) =>
      users.getAuthorizationContext(userId),
    ),
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.CATEGORIES_MANAGE),
    validateBody(createCategorySchema),
    controller.create,
  );
  router.get(
    "/",
    optionalAuthenticate,
    validateQuery(listCategoriesSchema),
    controller.list,
  );
  router.get(
    "/slug/:slug",
    optionalAuthenticate,
    validateParams(categorySlugParamsSchema),
    controller.getBySlug,
  );
  router.get(
    "/:id",
    optionalAuthenticate,
    validateParams(categoryParamsSchema),
    controller.getById,
  );
  router.patch(
    "/:id",
    createAuthenticateMiddleware((userId) =>
      users.getAuthorizationContext(userId),
    ),
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.CATEGORIES_MANAGE),
    validateParams(categoryParamsSchema),
    validateBody(updateCategorySchema),
    controller.update,
  );
  router.delete(
    "/:id",
    createAuthenticateMiddleware((userId) =>
      users.getAuthorizationContext(userId),
    ),
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.CATEGORIES_MANAGE),
    validateParams(categoryParamsSchema),
    controller.delete,
  );

  return router;
}