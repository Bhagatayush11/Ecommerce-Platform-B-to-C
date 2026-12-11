import { NextFunction, Request, Response } from "express";
import { ROUTE_ERROR_MESSAGES } from "../constants";
import { notFoundError } from "../errors/http-errors";

export function notFound(
  _req: Request,
  _res: Response,
  next: NextFunction,
) {
  next(notFoundError(ROUTE_ERROR_MESSAGES.NOT_FOUND));
}