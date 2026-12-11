import { NextFunction, Request, RequestHandler, Response } from "express";
import { AUTH_ERROR_MESSAGES } from "../constants";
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
        throw unauthorized(AUTH_ERROR_MESSAGES.INVALID_BEARER_TOKEN);
      }

      const { userId } = verifyAccessToken(match[1]);
      req.user = await resolveUserContext(userId);
      next();
    } catch (error) {
      next(error);
    }
  };
}
