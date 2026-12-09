import { NextFunction, Request, Response } from "express";
import { notFoundError } from "../errors/http-errors";

export function notFound(
  _req: Request,
  _res: Response,
  next: NextFunction,
) {
  next(notFoundError("Route not found"));
}