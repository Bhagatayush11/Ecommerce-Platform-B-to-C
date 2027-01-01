import type { ErrorRequestHandler } from "express";
import type { Logger } from "pino";
import { Prisma } from "../../../generated/prisma";
import { logger } from "../../config/logger";
import {
  DATABASE_ERROR_MESSAGES,
  HTTP_STATUS,
  SERVER_ERROR_MESSAGES,
} from "../constants";
import { AppError } from "../errors/app-error";
import {
  detectRequestSource,
  isApiRequestPath,
  normalizeRequestRoute,
} from "./request-logger";

function isHttpError(
  error: unknown,
): error is Error & { status?: unknown; details?: unknown } {
  return error instanceof Error && "status" in error;
}

export function createErrorHandler(
  loggerInstance: Logger = logger,
): ErrorRequestHandler {
  return (error, req, res, _next) => {
    const errorContext = {
      event: "http.request.error",
      ...(isApiRequestPath(req.originalUrl)
        ? { requestId: req.requestId }
        : {}),
      source: detectRequestSource(req),
      req: {
        method: req.method,
        url: normalizeRequestRoute(req),
        remoteAddress: req.socket.remoteAddress,
      },
      res: {
        statusCode:
          error instanceof AppError
            ? error.statusCode
            : isHttpError(error) && typeof error.status === "number"
              ? error.status
              : HTTP_STATUS.INTERNAL_SERVER_ERROR,
      },
    };
    const logUnexpectedError = () =>
      loggerInstance.error(
        { ...errorContext, err: error },
        "Unhandled request error",
      );

    if (error instanceof AppError) {
      if (error.statusCode === HTTP_STATUS.SERVICE_UNAVAILABLE) {
        loggerInstance.warn(
          { ...errorContext, err: error },
          "Service unavailable",
        );
        res.status(HTTP_STATUS.SERVICE_UNAVAILABLE).json({
          error: error.message,
          ...(error.details === undefined ? {} : { details: error.details }),
        });
        return;
      }

      if (error.statusCode >= 500) {
        logUnexpectedError();
        res
          .status(HTTP_STATUS.INTERNAL_SERVER_ERROR)
          .json({ error: SERVER_ERROR_MESSAGES.INTERNAL_ERROR });
        return;
      }

      res.status(error.statusCode).json({
        error: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
      });
      return;
    }

    if (isHttpError(error) && typeof error.status === "number") {
      if (error.status >= 500) {
        logUnexpectedError();
        res
          .status(HTTP_STATUS.INTERNAL_SERVER_ERROR)
          .json({ error: SERVER_ERROR_MESSAGES.INTERNAL_ERROR });
        return;
      }

      res.status(error.status).json({
        error: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
      });
      return;
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      res
        .status(HTTP_STATUS.CONFLICT)
        .json({ error: DATABASE_ERROR_MESSAGES.RECORD_ALREADY_EXISTS });
      return;
    }

    logUnexpectedError();
    res
      .status(HTTP_STATUS.INTERNAL_SERVER_ERROR)
      .json({ error: SERVER_ERROR_MESSAGES.INTERNAL_ERROR });
  };
}

export const errorHandler = createErrorHandler();