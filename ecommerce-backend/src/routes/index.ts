import { Router } from "express";
import { PrismaClient } from "../../generated/prisma";
import { createAuthRouter } from "../modules/auth/auth.routes";
import { createUsersRouter } from "../modules/users/users.routes";
import { createCategoriesRouter } from "../modules/categories/categories.routes";
import { createAdminRouter } from "../modules/admin/admin.routes";
import { createProductsRouter } from "../modules/products/products.routes";
import { createProductImagesRouter } from "../modules/product-images/product-images.routes";

export function createApiRouter(prisma: PrismaClient) {
  const router = Router();

  router.use("/auth", createAuthRouter(prisma));
  router.use("/users", createUsersRouter(prisma));
  router.use("/categories", createCategoriesRouter(prisma));
  router.use(createProductImagesRouter(prisma));
  router.use("/products", createProductsRouter(prisma));
  router.use("/admin", createAdminRouter(prisma));

  return router;
}