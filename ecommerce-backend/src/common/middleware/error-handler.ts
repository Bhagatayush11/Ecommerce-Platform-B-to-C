import { ErrorRequestHandler } from "express";
import { Prisma } from "../../../generated/prisma";
import {
  DATABASE_ERROR_MESSAGES,
  HTTP_STATUS,
  SERVER_ERROR_MESSAGES,
} from "../constants";
import { AppError } from "../errors/app-error";

function isHttpError(
  error: unknown,
): error is Error & { status?: unknown; details?: unknown } {
  return error instanceof Error && "status" in error;
}

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  _next,
) => {
  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      console.error("Unhandled API error", error);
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
      res
        .status(HTTP_STATUS.INTERNAL_SERVER_ERROR)
        .json({ error: SERVER_ERROR_MESSAGES.INTERNAL_ERROR });
      return;
    }

    res
      .status(error.status)
      .json({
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

  console.error("Unhandled API error", error);
  res
    .status(HTTP_STATUS.INTERNAL_SERVER_ERROR)
    .json({ error: SERVER_ERROR_MESSAGES.INTERNAL_ERROR });
};