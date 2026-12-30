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
import { VariantController } from "./variants.controller";
import { VariantRepository } from "./variants.repository";
import { VariantService } from "./variants.service";
import {
  attributeParamsSchema,
  attributeValueParamsSchema,
  createAttributeSchema,
  createAttributeValueSchema,
  createVariantsSchema,
  generateCombinationsSchema,
  listAttributesQuerySchema,
  productIdParamsSchema,
  updateAttributeSchema,
  updateAttributeValueSchema,
  updateVariantSchema,
  updateVariantStatusSchema,
  variantParamsSchema,
} from "./variants.validation";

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

export function createVariantsRouter(prisma: PrismaClient) {
  const users = new UserService(new UserRepository(prisma));
  const service = new VariantService(new VariantRepository(prisma));
  const controller = new VariantController(service);
  const router = Router();

  const resolveUserContext = (userId: string) =>
    users.getAuthorizationContext(userId);
  const authenticate = createAuthenticateMiddleware(resolveUserContext);
  const optionalAuthenticate = createOptionalAuthenticate(resolveUserContext);

  // Public customer endpoint
  router.get(
    "/products/:productId/variants",
    optionalAuthenticate,
    validateParams(productIdParamsSchema),
    controller.listPublicProductVariants,
  );

  // Admin attribute endpoints
  router.post(
    "/admin/attributes",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_UPDATE),
    validateBody(createAttributeSchema),
    controller.createAttribute,
  );
  router.get(
    "/admin/attributes",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_READ),
    validateQuery(listAttributesQuerySchema),
    controller.listAttributes,
  );
  router.get(
    "/admin/attributes/:id",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_READ),
    validateParams(attributeParamsSchema),
    controller.getAttributeById,
  );
  router.patch(
    "/admin/attributes/:id",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_UPDATE),
    validateParams(attributeParamsSchema),
    validateBody(updateAttributeSchema),
    controller.updateAttribute,
  );
  router.delete(
    "/admin/attributes/:id",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_DELETE),
    validateParams(attributeParamsSchema),
    controller.deleteAttribute,
  );
  router.post(
    "/admin/attributes/:id/values",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_UPDATE),
    validateParams(attributeParamsSchema),
    validateBody(createAttributeValueSchema),
    controller.addAttributeValue,
  );
  router.patch(
    "/admin/attributes/:id/values/:valueId",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_UPDATE),
    validateParams(attributeValueParamsSchema),
    validateBody(updateAttributeValueSchema),
    controller.updateAttributeValue,
  );
  router.delete(
    "/admin/attributes/:id/values/:valueId",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_DELETE),
    validateParams(attributeValueParamsSchema),
    controller.deleteAttributeValue,
  );

  // Admin product variant endpoints
  router.post(
    "/admin/products/:productId/variants/generate",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_UPDATE),
    validateParams(productIdParamsSchema),
    validateBody(generateCombinationsSchema),
    controller.generateCombinations,
  );
  router.post(
    "/admin/products/:productId/variants",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_UPDATE),
    validateParams(productIdParamsSchema),
    validateBody(createVariantsSchema),
    controller.createVariants,
  );
  router.get(
    "/admin/products/:productId/variants",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_READ),
    validateParams(productIdParamsSchema),
    controller.listAdminProductVariants,
  );
  router.patch(
    "/admin/variants/:variantId",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_UPDATE),
    validateParams(variantParamsSchema),
    validateBody(updateVariantSchema),
    controller.updateVariant,
  );
  router.patch(
    "/admin/variants/:variantId/status",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_UPDATE),
    validateParams(variantParamsSchema),
    validateBody(updateVariantStatusSchema),
    controller.updateVariantStatus,
  );
  router.delete(
    "/admin/variants/:variantId",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_DELETE),
    validateParams(variantParamsSchema),
    controller.deleteVariant,
  );

  return router;
}
