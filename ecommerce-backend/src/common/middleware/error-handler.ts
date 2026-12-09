import { ErrorRequestHandler } from "express";
import { Prisma } from "../../../generated/prisma";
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
    res.status(error.statusCode).json({
      error: error.message,
      ...(error.details === undefined ? {} : { details: error.details }),
    });
    return;
  }

  if (isHttpError(error) && typeof error.status === "number") {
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
    res.status(409).json({ error: "A record with that value already exists" });
    return;
  }

  console.error("Unhandled API error", error);
  res.status(500).json({ error: "Internal server error" });
};