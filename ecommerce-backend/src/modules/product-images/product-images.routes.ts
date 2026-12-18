import {
  NextFunction,
  Request,
  RequestHandler,
  Response,
  Router,
} from "express";
import multer from "multer";
import { PrismaClient } from "../../../generated/prisma";
import {
  PERMISSIONS,
  PRODUCT_IMAGE_ERROR_MESSAGES,
  ROLES,
} from "../../common/constants";
import { badRequest } from "../../common/errors/http-errors";
import { createAuthenticateMiddleware } from "../../common/middleware/authenticate";
import { authorize, authorizeRole } from "../../common/middleware/authorize";
import {
  validateBody,
  validateParams,
} from "../../common/middleware/validate";
import { env } from "../../config/env";
import { UserRepository } from "../users/users.repository";
import { UserService } from "../users/users.service";
import { ProductImageController } from "./product-images.controller";
import { ProductImageRepository } from "./product-images.repository";
import { ProductImageService } from "./product-images.service";
import {
  productImagePairParamsSchema,
  productImageParamsSchema,
  productImageProductParamsSchema,
  reorderProductImagesSchema,
  updateProductImageSchema,
  uploadProductImagesMetadataSchema,
} from "./product-images.validation";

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

function createImageUploadMiddleware(): RequestHandler {
  const parseMultipart = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: env.PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES,
      files: env.PRODUCT_IMAGE_MAX_FILES_PER_REQUEST,
      fields: 1,
      fieldSize: 10 * 1024,
    },
  }).array("images", env.PRODUCT_IMAGE_MAX_FILES_PER_REQUEST);

  return (req: Request, res: Response, next: NextFunction): void => {
    parseMultipart(req, res, (error: unknown) => {
      if (!error) {
        next();
        return;
      }

      if (error instanceof multer.MulterError) {
        const message =
          error.code === "LIMIT_FILE_SIZE"
            ? PRODUCT_IMAGE_ERROR_MESSAGES.FILE_TOO_LARGE
            : PRODUCT_IMAGE_ERROR_MESSAGES.INVALID_FILE_COUNT;
        next(badRequest(message));
        return;
      }
      next(error);
    });
  };
}

export function createProductImagesRouter(prisma: PrismaClient) {
  const images = new ProductImageService(new ProductImageRepository(prisma));
  const users = new UserService(new UserRepository(prisma));
  const controller = new ProductImageController(images);
  const router = Router();

  const resolveUserContext = (userId: string) =>
    users.getAuthorizationContext(userId);
  const optionalAuthenticate = createOptionalAuthenticate(resolveUserContext);
  const authenticate = createAuthenticateMiddleware(resolveUserContext);
  const uploadImages = createImageUploadMiddleware();

  router.post(
    "/products/:productId/images",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_UPDATE),
    validateParams(productImageProductParamsSchema),
    uploadImages,
    validateBody(uploadProductImagesMetadataSchema),
    controller.upload,
  );
  router.get(
    "/products/:productId/images",
    optionalAuthenticate,
    validateParams(productImageProductParamsSchema),
    controller.listByProduct,
  );
  router.patch(
    "/products/:productId/images/:imageId/primary",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_UPDATE),
    validateParams(productImagePairParamsSchema),
    controller.setPrimary,
  );
  router.patch(
    "/products/:productId/images/reorder",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_UPDATE),
    validateParams(productImageProductParamsSchema),
    validateBody(reorderProductImagesSchema),
    controller.reorder,
  );
  router.get(
    "/product-images/:imageId",
    optionalAuthenticate,
    validateParams(productImageParamsSchema),
    controller.getById,
  );
  router.patch(
    "/product-images/:imageId",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_UPDATE),
    validateParams(productImageParamsSchema),
    validateBody(updateProductImageSchema),
    controller.update,
  );
  router.delete(
    "/product-images/:imageId",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PRODUCTS_DELETE),
    validateParams(productImageParamsSchema),
    controller.delete,
  );

  return router;
}