import { Router } from "express";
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
import { InventoryController } from "./inventory.controller";
import { InventoryRepository } from "./inventory.repository";
import { InventoryService } from "./inventory.service";
import {
  addStockSchema,
  adjustStockSchema,
  inventoryProductParamsSchema,
  inventoryVariantParamsSchema,
  listInventorySchema,
  listInventoryTransactionsSchema,
  lowStockInventorySchema,
  productHistoryQuerySchema,
  removeStockSchema,
} from "./inventory.validation";

export function createInventoryRouter(prisma: PrismaClient) {
  const users = new UserService(new UserRepository(prisma));
  const inventoryService = new InventoryService(new InventoryRepository(prisma));
  const controller = new InventoryController(inventoryService);
  const router = Router();

  const validateProductParams = validateParams(inventoryProductParamsSchema);
  const validateVariantParams = validateParams(inventoryVariantParamsSchema);

  router.use(
    createAuthenticateMiddleware((userId) =>
      users.getAuthorizationContext(userId),
    ),
    authorizeRole(ROLES.ADMIN),
  );

  router.get(
    "/",
    authorize(PERMISSIONS.INVENTORY_READ),
    validateQuery(listInventorySchema),
    controller.list,
  );
  router.get(
    "/low-stock",
    authorize(PERMISSIONS.INVENTORY_READ),
    validateQuery(lowStockInventorySchema),
    controller.getLowStock,
  );
  router.get(
    "/transactions",
    authorize(PERMISSIONS.INVENTORY_HISTORY_READ),
    validateQuery(listInventoryTransactionsSchema),
    controller.listTransactions,
  );
  router.get(
    "/variants/:variantId",
    authorize(PERMISSIONS.INVENTORY_READ),
    validateVariantParams,
    controller.getByVariantId,
  );
  router.get(
    "/variants/:variantId/history",
    authorize(PERMISSIONS.INVENTORY_HISTORY_READ),
    validateVariantParams,
    validateQuery(productHistoryQuerySchema),
    controller.getVariantHistory,
  );
  router.post(
    "/variants/:variantId/add-stock",
    authorize(PERMISSIONS.INVENTORY_UPDATE),
    validateVariantParams,
    validateBody(addStockSchema),
    controller.addVariantStock,
  );
  router.post(
    "/variants/:variantId/remove-stock",
    authorize(PERMISSIONS.INVENTORY_UPDATE),
    validateVariantParams,
    validateBody(removeStockSchema),
    controller.removeVariantStock,
  );
  router.post(
    "/variants/:variantId/adjust-stock",
    authorize(PERMISSIONS.INVENTORY_ADJUST),
    validateVariantParams,
    validateBody(adjustStockSchema),
    controller.adjustVariantStock,
  );
  router.get(
    "/:productId",
    authorize(PERMISSIONS.INVENTORY_READ),
    validateProductParams,
    controller.getByProductId,
  );
  router.get(
    "/:productId/history",
    authorize(PERMISSIONS.INVENTORY_HISTORY_READ),
    validateProductParams,
    validateQuery(productHistoryQuerySchema),
    controller.getProductHistory,
  );
  router.post(
    "/:productId/add-stock",
    authorize(PERMISSIONS.INVENTORY_UPDATE),
    validateProductParams,
    validateBody(addStockSchema),
    controller.addStock,
  );
  router.post(
    "/:productId/remove-stock",
    authorize(PERMISSIONS.INVENTORY_UPDATE),
    validateProductParams,
    validateBody(removeStockSchema),
    controller.removeStock,
  );
  router.post(
    "/:productId/adjust-stock",
    authorize(PERMISSIONS.INVENTORY_ADJUST),
    validateProductParams,
    validateBody(adjustStockSchema),
    controller.adjustStock,
  );

  return router;
}
