import { Router } from "express";
import { PrismaClient } from "../../../generated/prisma";
import { ROLES } from "../../common/constants";
import { createAuthenticateMiddleware } from "../../common/middleware/authenticate";
import { authorizeRole } from "../../common/middleware/authorize";
import {
  validateBody,
  validateParams,
} from "../../common/middleware/validate";
import { UserRepository } from "../users/users.repository";
import { UserService } from "../users/users.service";
import { CartController } from "./cart.controller";
import { CartRepository } from "./cart.repository";
import { CartService } from "./cart.service";
import {
  addCartItemSchema,
  cartProductParamsSchema,
  updateCartItemSchema,
} from "./cart.validation";

export function createCartRouter(prisma: PrismaClient) {
  const users = new UserService(new UserRepository(prisma));
  const cartService = new CartService(new CartRepository(prisma));
  const controller = new CartController(cartService);
  const router = Router();

  const validateProductParams = validateParams(cartProductParamsSchema);

  router.use(
    createAuthenticateMiddleware((userId) =>
      users.getAuthorizationContext(userId),
    ),
    authorizeRole(ROLES.USER),
  );

  router.get("/", controller.getCart);
  router.post("/items", validateBody(addCartItemSchema), controller.addItem);
  router.patch(
    "/items/:productId",
    validateProductParams,
    validateBody(updateCartItemSchema),
    controller.updateItem,
  );
  router.delete(
    "/items/:productId",
    validateProductParams,
    controller.removeItem,
  );
  router.delete("/", controller.clearCart);

  return router;
}
