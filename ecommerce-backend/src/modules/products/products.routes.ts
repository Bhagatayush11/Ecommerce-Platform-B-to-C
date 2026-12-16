import {
  NextFunction,
  Request,
  RequestHandler,
  Response,
  Router,
} from "express";
import { PrismaClient } from "../../../generated/prisma";
import { PERMISSIONS, ROLES } from "../../common/constants";
import { createAuthenticateMiddleware } from "../../common/middleware/authenticate";
import { authorize, authorizeRole } from "../../common/middleware/authorize";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../common/middleware/validate";
import { UserRepository } from "../users/users.repository";
import { UserService } from "../users/users.service";
import { ProductController } from "./products.controller";
import { ProductRepository } from "./products.repository";
import { ProductService } from "./products.service";
import {
  createProductSchema,
  featuredProductsSchema,
  listProductsSchema,
  productParamsSchema,
  productSlugParamsSchema,
  updateProductSchema,
} from "./products.validation";

function createOptionalAuthenticate(
  resolveUserContext: (userId: string) => Promise<{
    id: string;
    roles: string[];
    permissions: string[];
  }>,
): RequestHandler {
  const authenticateIfPresent =
    createAuthenticateMiddleware(resolveUserContext);
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.get("authorization")) {
      next();
      return;
    }
    authenticateIfPresent(req, res, next);
  };
}

export function createProductsRouter(prisma: PrismaClient) {
  const products = new ProductService(new ProductRepository(prisma));
  const users = new UserService(new UserRepository(prisma));
  const controller = new ProductController(products);
  const router = Router();

  const optionalAuthenticate = createOptionalAuthenticate((userId) =>
    users.getAuthorizationContext(userId),
  );
  const authenticate = (req: Request, res: Response, next: NextFunction) =>
    createAuthenticateMiddleware((userId) =>
      users.getAuthorizationContext(userId),
    )(req, res, next);

  router.post(
    "/",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_CREATE),
    validateBody(createProductSchema),
    controller.create,
  );
  router.get(
    "/",
    optionalAuthenticate,
    validateQuery(listProductsSchema),
    controller.list,
  );
  router.get(
    "/featured",
    optionalAuthenticate,
    validateQuery(featuredProductsSchema),
    controller.featured,
  );
  router.get(
    "/slug/:slug",
    optionalAuthenticate,
    validateParams(productSlugParamsSchema),
    controller.getBySlug,
  );
  router.get(
    "/:id",
    optionalAuthenticate,
    validateParams(productParamsSchema),
    controller.getById,
  );
  router.patch(
    "/:id",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_UPDATE),
    validateParams(productParamsSchema),
    validateBody(updateProductSchema),
    controller.update,
  );
  router.delete(
    "/:id",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_DELETE),
    validateParams(productParamsSchema),
    controller.delete,
  );

  return router;
}