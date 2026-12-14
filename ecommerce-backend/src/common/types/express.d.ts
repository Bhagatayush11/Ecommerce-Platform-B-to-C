import { AuthenticatedUserContext } from "../middleware/authenticate";

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUserContext;
      requestId?: string;
    }
  }
}

export {};
