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
import { OrderRepository } from "../orders/orders.repository";
import { OrderService } from "../orders/orders.service";
import { UserRepository } from "../users/users.repository";
import { UserService } from "../users/users.service";
import { PaymentGatewayFactory } from "./payment.factory";
import { PaymentController } from "./payments.controller";
import { PaymentRepository } from "./payments.repository";
import { PaymentService } from "./payments.service";
import {
  createPaymentSchema,
  initiateRefundSchema,
  listAdminPaymentsSchema,
  listPaymentAuditLogsSchema,
  paymentOrderParamsSchema,
  paymentParamsSchema,
  verifyPaymentSchema,
} from "./payments.validation";
import { PaymentWebhookController } from "./webhook.controller";

export function createPaymentsRouter(prisma: PrismaClient) {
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
  const paymentService = new PaymentService(
    new PaymentRepository(prisma),
    new PaymentGatewayFactory(),
    orderService,
  );

  const controller = new PaymentController(paymentService);
  const webhookController = new PaymentWebhookController(paymentService);
  const router = Router();
  const authenticate = createAuthenticateMiddleware((userId) =>
    users.getAuthorizationContext(userId),
  );

  // Public provider webhook endpoints (protected by raw-body signature verification, NOT JWT).
  router.post("/webhooks/razorpay", webhookController.razorpay);
  router.post("/webhooks/stripe", webhookController.stripe);
  router.post("/webhooks/paypal", webhookController.paypal);

  // Admin payment management endpoints
  router.get(
    "/admin",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PAYMENTS_READ),
    validateQuery(listAdminPaymentsSchema),
    controller.listAdminPayments,
  );
  router.post(
    "/admin/reconcile",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PAYMENTS_REFUND),
    controller.reconcilePayments,
  );
  router.get(
    "/admin/audit-logs",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PAYMENTS_READ),
    validateQuery(listPaymentAuditLogsSchema),
    controller.listAdminPaymentAuditLogs,
  );
  router.get(
    "/admin/:paymentId",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PAYMENTS_READ),
    validateParams(paymentParamsSchema),
    controller.getAdminPaymentById,
  );
  router.post(
    "/admin/:paymentId/refunds",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PAYMENTS_REFUND),
    validateParams(paymentParamsSchema),
    validateBody(initiateRefundSchema),
    controller.initiateRefund,
  );
  router.get(
    "/admin/:paymentId/refunds",
    authenticate,
    authorizeRole(ROLES.ADMIN),
    authorize(PERMISSIONS.PAYMENTS_READ),
    validateParams(paymentParamsSchema),
    controller.listRefundsForPayment,
  );

  // Public provider discovery endpoint (exposes only non-secret public metadata)
  router.get("/providers", controller.listAvailableProviders);

  const requirePaymentVerification = createRequireVerificationMiddleware(
    env.PAYMENT_VERIFICATION_POLICY,
    (userId) => users.getVerificationState(userId),
  );

  // Customer payment endpoints
  router.post(
    "/",
    authenticate,
    authorizeRole(ROLES.USER),
    requirePaymentVerification,
    validateBody(createPaymentSchema),
    controller.createPayment,
  );
  router.get(
    "/order/:orderId",
    authenticate,
    authorizeRole(ROLES.USER),
    validateParams(paymentOrderParamsSchema),
    controller.listMyOrderPayments,
  );
  router.get(
    "/:paymentId",
    authenticate,
    authorizeRole(ROLES.USER),
    validateParams(paymentParamsSchema),
    controller.getMyPaymentById,
  );
  router.post(
    "/:paymentId/verify",
    authenticate,
    authorizeRole(ROLES.USER),
    requirePaymentVerification,
    validateParams(paymentParamsSchema),
    validateBody(verifyPaymentSchema),
    controller.verifyPayment,
  );

  return router;
}
