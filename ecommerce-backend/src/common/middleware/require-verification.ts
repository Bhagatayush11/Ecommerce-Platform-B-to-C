import type { NextFunction, Request, Response } from "express";
import {
  AUTH_ERROR_MESSAGES,
  VERIFICATION_ERROR_MESSAGES,
  type VerificationPolicy,
} from "../constants";
import { forbidden, unauthorized } from "../errors/http-errors";

export interface UserVerificationState {
  emailVerified: boolean;
  phoneVerified: boolean;
}

export type LoadVerificationState = (
  userId: string,
) => Promise<UserVerificationState>;

export function createRequireVerificationMiddleware(
  policy: VerificationPolicy,
  loadState: LoadVerificationState,
) {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    if (policy === "NONE") {
      next();
      return;
    }

    const userId = req.user?.id;
    if (!userId) {
      next(unauthorized(AUTH_ERROR_MESSAGES.AUTHENTICATION_REQUIRED));
      return;
    }

    try {
      const state = await loadState(userId);
      if (policy === "EMAIL" && !state.emailVerified) {
        next(forbidden(VERIFICATION_ERROR_MESSAGES.EMAIL_VERIFICATION_REQUIRED));
        return;
      }
      if (policy === "PHONE" && !state.phoneVerified) {
        next(forbidden(VERIFICATION_ERROR_MESSAGES.PHONE_VERIFICATION_REQUIRED));
        return;
      }
      if (policy === "BOTH" && (!state.emailVerified || !state.phoneVerified)) {
        next(
          forbidden(
            VERIFICATION_ERROR_MESSAGES.EMAIL_AND_PHONE_VERIFICATION_REQUIRED,
          ),
        );
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
