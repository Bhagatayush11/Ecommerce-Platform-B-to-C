import { NextFunction, Request, RequestHandler, Response, Router } from "express";
import multer from "multer";
import { PrismaClient } from "../../../generated/prisma";
import {
  APP_CONSTANTS,
  BULK_IMPORT_ERROR_MESSAGES,
  HTTP_STATUS,
  PERMISSIONS,
  ROLES,
} from "../../common/constants";
import { AppError } from "../../common/errors/app-error";
import { badRequest } from "../../common/errors/http-errors";
import { createAuthenticateMiddleware } from "../../common/middleware/authenticate";
import { authorize, authorizeRole } from "../../common/middleware/authorize";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../common/middleware/validate";
import { InventoryRepository } from "../inventory/inventory.repository";
import { InventoryService } from "../inventory/inventory.service";
import { ProductRepository } from "../products/products.repository";
import { ProductService } from "../products/products.service";
import { UserRepository } from "../users/users.repository";
import { UserService } from "../users/users.service";
import { BulkImportController } from "./bulk-import.controller";
import { BulkImportRepository } from "./bulk-import.repository";
import { BulkImportService } from "./bulk-import.service";
import {
  confirmImportSchema,
  historyQuerySchema,
  jobIdParamsSchema,
  previewQuerySchema,
  validateImportSchema,
} from "./bulk-import.validation";

function createUploadRateLimiter(): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, _res: Response, next: NextFunction): void => {
    const key = req.user?.id ?? req.ip ?? "unknown";
    const now = Date.now();
    const record = hits.get(key);

    if (!record || record.resetAt <= now) {
      hits.set(key, {
        count: 1,
        resetAt: now + APP_CONSTANTS.BULK_IMPORT_RATE_LIMIT_WINDOW_MS,
      });
      next();
      return;
    }

    if (record.count >= APP_CONSTANTS.BULK_IMPORT_RATE_LIMIT_MAX_UPLOADS) {
      next(
        new AppError(
          HTTP_STATUS.TOO_MANY_REQUESTS ?? 429,
          BULK_IMPORT_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED,
        ),
      );
      return;
    }

    record.count++;
    next();
  };
}

function createFileUploadMiddleware(): RequestHandler {
  const parseSingle = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: APP_CONSTANTS.BULK_IMPORT_MAX_FILE_SIZE_BYTES,
      files: 1,
      fields: 5,
      fieldSize: 10 * 1024,
    },
  }).single("file");

  return (req: Request, res: Response, next: NextFunction): void => {
    parseSingle(req, res, (error: unknown) => {
      if (!error) {
        next();
        return;
      }
      if (error instanceof multer.MulterError) {
        const message =
          error.code === "LIMIT_FILE_SIZE"
            ? BULK_IMPORT_ERROR_MESSAGES.FILE_TOO_LARGE
            : BULK_IMPORT_ERROR_MESSAGES.INVALID_FILE_TYPE;
        next(badRequest(message));
        return;
      }
      next(error);
    });
  };
}

export function createBulkImportRouter(prisma: PrismaClient) {
  const users = new UserService(new UserRepository(prisma));
  const productRepository = new ProductRepository(prisma);
  const productService = new ProductService(productRepository);
  const inventoryService = new InventoryService(new InventoryRepository(prisma));
  const repository = new BulkImportRepository(prisma);
  const service = new BulkImportService(
    repository,
    productService,
    productRepository,
    inventoryService,
  );
  const controller = new BulkImportController(service);
  const router = Router();

  router.use(
    createAuthenticateMiddleware((userId) =>
      users.getAuthorizationContext(userId),
    ),
    authorizeRole(ROLES.ADMIN),
  );

  const uploadRateLimiter = createUploadRateLimiter();
  const uploadMiddleware = createFileUploadMiddleware();

  router.get(
    "/history",
    authorize(PERMISSIONS.PRODUCTS_READ),
    validateQuery(historyQuerySchema),
    controller.getHistory,
  );

  router.post(
    "/upload",
    authorize(PERMISSIONS.PRODUCTS_CREATE),
    uploadRateLimiter,
    uploadMiddleware,
    controller.upload,
  );

  router.get(
    "/:jobId",
    authorize(PERMISSIONS.PRODUCTS_READ),
    validateParams(jobIdParamsSchema),
    controller.getJob,
  );

  router.get(
    "/:jobId/preview",
    authorize(PERMISSIONS.PRODUCTS_READ),
    validateParams(jobIdParamsSchema),
    validateQuery(previewQuerySchema),
    controller.getPreview,
  );

  router.post(
    "/:jobId/validate",
    authorize(PERMISSIONS.PRODUCTS_CREATE),
    validateParams(jobIdParamsSchema),
    validateBody(validateImportSchema),
    controller.validate,
  );

  router.post(
    "/:jobId/confirm",
    authorize(PERMISSIONS.PRODUCTS_CREATE),
    validateParams(jobIdParamsSchema),
    validateBody(confirmImportSchema),
    controller.confirm,
  );

  router.get(
    "/:jobId/results",
    authorize(PERMISSIONS.PRODUCTS_READ),
    validateParams(jobIdParamsSchema),
    validateQuery(previewQuerySchema),
    controller.getResults,
  );

  return router;
}
