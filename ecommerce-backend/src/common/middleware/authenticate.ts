import { NextFunction, Request, RequestHandler, Response } from "express";
import { unauthorized } from "../errors/http-errors";
import { verifyAccessToken } from "../utils/token";

export interface AuthenticatedUserContext {
  id: string;
  roles: string[];
  permissions: string[];
}

type UserContextResolver = (
  userId: string,
) => Promise<AuthenticatedUserContext>;

export function createAuthenticateMiddleware(
  resolveUserContext: UserContextResolver,
): RequestHandler {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const authorization = req.get("authorization");
      const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);
      if (!match) {
        throw unauthorized("A valid bearer token is required");
      }

      const { userId } = verifyAccessToken(match[1]);
      req.user = await resolveUserContext(userId);
      next();
    } catch (error) {
      next(error);
    }
  };
}
