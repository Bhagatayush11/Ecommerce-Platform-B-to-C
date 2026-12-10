import { AppError } from "./app-error";

export const badRequest = (message: string, details?: unknown) =>
  new AppError(400, message, details);

export const unauthorized = (message = "Authentication failed") =>
  new AppError(401, message);

export const forbidden = (message = "Insufficient permissions") =>
  new AppError(403, message);

export const notFoundError = (message = "Resource not found") =>
  new AppError(404, message);

export const conflict = (message: string) => new AppError(409, message);