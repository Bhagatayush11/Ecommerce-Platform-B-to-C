import { Router } from "express";
import { PrismaClient } from "../../generated/prisma";
import { createAuthRouter } from "../modules/auth/auth.routes";
import { createUsersRouter } from "../modules/users/users.routes";
import { createCategoriesRouter } from "../modules/categories/categories.routes";
import { createAdminRouter } from "../modules/admin/admin.routes";
import { createProductsRouter } from "../modules/products/products.routes";
import { createProductImagesRouter } from "../modules/product-images/product-images.routes";
import { createInventoryRouter } from "../modules/inventory/inventory.routes";
import { createCartRouter } from "../modules/cart/cart.routes";
import {
  createAdminOrdersRouter,
  createOrdersRouter,
} from "../modules/orders/orders.routes";
import { createPaymentsRouter } from "../modules/payments/payments.routes";
import { createBulkImportRouter } from "../modules/bulk-product-import/bulk-import.routes";
import { createVariantsRouter } from "../modules/variants/variants.routes";

export function createApiRouter(prisma: PrismaClient) {
  const router = Router();

  router.use("/auth", createAuthRouter(prisma));
  router.use("/users", createUsersRouter(prisma));
  router.use("/categories", createCategoriesRouter(prisma));
  router.use(createProductImagesRouter(prisma));
  router.use(createVariantsRouter(prisma));
  router.use("/products", createProductsRouter(prisma));
  router.use("/inventory", createInventoryRouter(prisma));
  router.use("/cart", createCartRouter(prisma));
  router.use("/orders", createOrdersRouter(prisma));
  router.use("/admin/orders", createAdminOrdersRouter(prisma));
  router.use("/admin/bulk-import", createBulkImportRouter(prisma));
  router.use("/payments", createPaymentsRouter(prisma));
  router.use("/admin", createAdminRouter(prisma));

  return router;
}