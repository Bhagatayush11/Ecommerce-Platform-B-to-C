import { NextFunction, Request, RequestHandler, Response } from "express";
import {
  AUTH_ERROR_MESSAGES,
  PermissionKey,
} from "../constants";
import { forbidden, unauthorized } from "../errors/http-errors";

export function authorize(...requiredPermissions: PermissionKey[]): RequestHandler {
  return (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): void => {
    if (!req.user) {
      next(unauthorized(AUTH_ERROR_MESSAGES.AUTHENTICATION_REQUIRED));
      return;
    }

    if (
      !requiredPermissions.every((permission) =>
        req.user?.permissions.includes(permission),
      )
    ) {
      next(forbidden());
      return;
    }

    next();
  };
}
