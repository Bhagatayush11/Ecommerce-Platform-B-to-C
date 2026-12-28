import { AuthenticatedUserContext } from "../middleware/authenticate";

declare global {
  namespace Express {
    interface Request {
      rawBody?: Buffer;
      user?: AuthenticatedUserContext;
      requestId?: string;
    }
  }
}

export {};
