import { NextFunction, Request, RequestHandler, Response } from "express";
import { ZodType } from "zod";
import { VALIDATION_ERROR_MESSAGES } from "../constants";
import { badRequest } from "../errors/http-errors";

export function validateBody(schema: ZodType): RequestHandler {
  return (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(
        badRequest(
          VALIDATION_ERROR_MESSAGES.VALIDATION_FAILED,
          result.error.issues,
        ),
      );
      return;
    }

    req.body = result.data;
    next();
  };
}

export function validateParams<T extends object>(
  schema: ZodType<T>,
): RequestHandler {
  return (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): void => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      next(
        badRequest(
          VALIDATION_ERROR_MESSAGES.INVALID_ROUTE_PARAMETERS,
          result.error.issues,
        ),
      );
      return;
    }

    Object.assign(req.params, result.data);
    next();
  };
}

export function validateQuery<T extends object>(schema: ZodType<T>): RequestHandler {
  return (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(
        badRequest(
          VALIDATION_ERROR_MESSAGES.VALIDATION_FAILED,
          result.error.issues,
        ),
      );
      return;
    }
    // Express 5 exposes req.query as a getter, so assign the parsed output directly.
    Object.defineProperty(req, "query", {
      value: result.data,
      configurable: true,
      enumerable: true,
      writable: true,
    });
    next();
  };
}