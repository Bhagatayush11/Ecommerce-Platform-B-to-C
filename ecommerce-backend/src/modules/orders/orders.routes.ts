import { Router } from "express";
import { PrismaClient } from "../../../generated/prisma";
import { env } from "../../config/env";
import { PERMISSIONS, ROLES } from "../../common/constants";
import { createAuthenticateMiddleware } from "../../common/middleware/authenticate";
import { authorize, authorizeRole } from "../../common/middleware/authorize";
import { createRequireVerificationMiddleware } from "../../common/middleware/require-verification";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../common/middleware/validate";
import { CartRepository } from "../cart/cart.repository";
import { CartService } from "../cart/cart.service";
import { InventoryRepository } from "../inventory/inventory.repository";
import { InventoryService } from "../inventory/inventory.service";
import { UserRepository } from "../users/users.repository";
import { UserService } from "../users/users.service";
import { OrderController } from "./orders.controller";
import { OrderRepository } from "./orders.repository";
import { OrderService } from "./orders.service";
import {
  cancelOrderSchema,
  createOrderSchema,
  listAdminOrdersSchema,
  listMyOrdersSchema,
  listOrderAuditLogsSchema,
  orderHistoryQuerySchema,
  orderParamsSchema,
  updateOrderStatusSchema,
} from "./orders.validation";

function createOrderController(prisma: PrismaClient): {
  controller: OrderController;
  users: UserService;
} {
  const users = new UserService(new UserRepository(prisma));
  const cartService = new CartService(new CartRepository(prisma));
  const inventoryService = new InventoryService(
    new InventoryRepository(prisma),
  );
  const orderService = new OrderService(
    new OrderRepository(prisma),
    cartService,
    inventoryService,
  );
  return { controller: new OrderController(orderService), users };
}

export function createOrdersRouter(prisma: PrismaClient) {
  const { controller, users } = createOrderController(prisma);
  const router = Router();
  const validateOrderParams = validateParams(orderParamsSchema);

  router.use(
    createAuthenticateMiddleware((userId) =>
      users.getAuthorizationContext(userId),
    ),
    authorizeRole(ROLES.USER),
  );

  router.post(
    "/",
    createRequireVerificationMiddleware(
      env.CHECKOUT_VERIFICATION_POLICY,
      (userId) => users.getVerificationState(userId),
    ),
    validateBody(createOrderSchema),
    controller.createOrder,
  );
  router.get("/", validateQuery(listMyOrdersSchema), controller.listMyOrders);
  router.get("/:orderId", validateOrderParams, controller.getMyOrderById);
  router.get(
    "/:orderId/history",
    validateOrderParams,
    validateQuery(orderHistoryQuerySchema),
    controller.getMyOrderHistory,
  );
  router.patch(
    "/:orderId/cancel",
    validateOrderParams,
    validateBody(cancelOrderSchema),
    controller.cancelMyOrder,
  );

  return router;
}

export function createAdminOrdersRouter(prisma: PrismaClient) {
  const { controller, users } = createOrderController(prisma);
  const router = Router();
  const validateOrderParams = validateParams(orderParamsSchema);

  router.use(
    createAuthenticateMiddleware((userId) =>
      users.getAuthorizationContext(userId),
    ),
    authorizeRole(ROLES.ADMIN),
  );

  router.get(
    "/",
    authorize(PERMISSIONS.ORDERS_READ),
    validateQuery(listAdminOrdersSchema),
    controller.listAdminOrders,
  );
  router.get(
    "/audit-logs",
    authorize(PERMISSIONS.ORDERS_READ),
    validateQuery(listOrderAuditLogsSchema),
    controller.listAdminOrderAuditLogs,
  );
  router.get(
    "/:orderId",
    authorize(PERMISSIONS.ORDERS_READ),
    validateOrderParams,
    controller.getAdminOrderById,
  );
  router.get(
    "/:orderId/history",
    authorize(PERMISSIONS.ORDERS_READ),
    validateOrderParams,
    validateQuery(orderHistoryQuerySchema),
    controller.getAdminOrderHistory,
  );
  router.patch(
    "/:orderId/status",
    authorize(PERMISSIONS.ORDERS_UPDATE),
    validateOrderParams,
    validateBody(updateOrderStatusSchema),
    controller.updateOrderStatus,
  );
  router.patch(
    "/:orderId/cancel",
    authorize(PERMISSIONS.ORDERS_UPDATE),
    validateOrderParams,
    validateBody(cancelOrderSchema),
    controller.cancelOrderAsAdmin,
  );

  return router;
}
