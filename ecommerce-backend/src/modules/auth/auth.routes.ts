import { Router } from "express";
import { PrismaClient } from "../../../generated/prisma";
import { createAuthenticateMiddleware } from "../../common/middleware/authenticate";
import { validateBody } from "../../common/middleware/validate";
import { AuthRepository } from "./auth.repository";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { VerificationRepository } from "./verification.repository";
import { VerificationService } from "./verification.service";
import {
  loginSchema,
  logoutSchema,
  refreshTokenSchema,
  registerSchema,
  sendPhoneVerificationSchema,
  verifyOtpSchema,
} from "./auth.validation";
import { UserRepository } from "../users/users.repository";
import { UserService } from "../users/users.service";

export function createAuthRouter(prisma: PrismaClient) {
  const users = new UserService(new UserRepository(prisma));
  const verification = new VerificationService(
    new VerificationRepository(prisma),
  );
  const controller = new AuthController(
    new AuthService(users, new AuthRepository(prisma), verification),
    verification,
  );
  const authenticate = createAuthenticateMiddleware((userId) =>
    users.getAuthorizationContext(userId),
  );
  const router = Router();

  router.post("/register", validateBody(registerSchema), controller.register);
  router.post("/login", validateBody(loginSchema), controller.login);
  router.post(
    "/refresh",
    validateBody(refreshTokenSchema),
    controller.refresh,
  );
  router.post("/logout", validateBody(logoutSchema), controller.logout);

  // Email verification (authenticated user only)
  router.post(
    "/email/send-verification",
    authenticate,
    controller.sendEmailVerification,
  );
  router.post(
    "/email/resend-verification",
    authenticate,
    controller.sendEmailVerification,
  );
  router.post(
    "/email/verify",
    authenticate,
    validateBody(verifyOtpSchema),
    controller.verifyEmail,
  );

  // Phone verification (authenticated user only)
  router.post(
    "/phone/send-verification",
    authenticate,
    validateBody(sendPhoneVerificationSchema),
    controller.sendPhoneVerification,
  );
  router.post(
    "/phone/resend-verification",
    authenticate,
    validateBody(sendPhoneVerificationSchema),
    controller.sendPhoneVerification,
  );
  router.post(
    "/phone/verify",
    authenticate,
    validateBody(verifyOtpSchema),
    controller.verifyPhone,
  );

  return router;
}
