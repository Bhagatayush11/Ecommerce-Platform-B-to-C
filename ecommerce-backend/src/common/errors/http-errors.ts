import { AppError } from "./app-error";
import {
  AUTH_ERROR_MESSAGES,
  AUTHORIZATION_ERROR_MESSAGES,
  COMMON_ERROR_MESSAGES,
  HTTP_STATUS,
} from "../constants";

export const badRequest = (message: string, details?: unknown) =>
  new AppError(HTTP_STATUS.BAD_REQUEST, message, details);

export const unauthorized = (
  message: string = AUTH_ERROR_MESSAGES.AUTHENTICATION_REQUIRED,
) => new AppError(HTTP_STATUS.UNAUTHORIZED, message);

export const forbidden = (
  message: string = AUTHORIZATION_ERROR_MESSAGES.INSUFFICIENT_PERMISSIONS,
) => new AppError(HTTP_STATUS.FORBIDDEN, message);

export const notFoundError = (
  message: string = COMMON_ERROR_MESSAGES.RESOURCE_NOT_FOUND,
) => new AppError(HTTP_STATUS.NOT_FOUND, message);

export const conflict = (message: string) =>
  new AppError(HTTP_STATUS.CONFLICT, message);

export const tooManyRequests = (message: string, details?: unknown) =>
  new AppError(HTTP_STATUS.TOO_MANY_REQUESTS, message, details);

export const serviceUnavailable = (message: string, details?: unknown) =>
  new AppError(HTTP_STATUS.SERVICE_UNAVAILABLE, message, details);