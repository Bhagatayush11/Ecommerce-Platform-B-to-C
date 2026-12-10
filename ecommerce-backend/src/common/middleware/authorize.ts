import { NextFunction, Request, RequestHandler, Response } from "express";
import { PermissionKey } from "../constants/permissions";
import { forbidden, unauthorized } from "../errors/http-errors";

export function authorize(...requiredPermissions: PermissionKey[]): RequestHandler {
  return (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): void => {
    if (!req.user) {
      next(unauthorized());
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
