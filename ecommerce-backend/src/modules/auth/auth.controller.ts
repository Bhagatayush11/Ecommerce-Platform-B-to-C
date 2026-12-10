import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AuthService } from "./auth.service";
import {
  loginSchema,
  logoutSchema,
  refreshTokenSchema,
  registerSchema,
} from "./auth.validation";
import { AuthRequestMetadata } from "./auth.types";

export class AuthController {
  constructor(private readonly auth: AuthService) {}

  private getRequestMetadata(req: Request): AuthRequestMetadata {
    return {
      userAgent: req.get("user-agent") ?? null,
      ipAddress: req.ip ?? null,
    };
  }

  private handleError(error: unknown, next: NextFunction) {
    if (error instanceof ZodError) {
      next(
        Object.assign(new Error("Validation failed"), {
          status: 400,
          details: error.issues,
        }),
      );
      return;
    }

    next(error);
  }

  register = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = registerSchema.parse(req.body);
      res
        .status(201)
        .json(await this.auth.register(input, this.getRequestMetadata(req)));
    } catch (error) {
      this.handleError(error, next);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = loginSchema.parse(req.body);
      res
        .status(200)
        .json(await this.auth.login(input, this.getRequestMetadata(req)));
    } catch (error) {
      this.handleError(error, next);
    }
  };

  refresh = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { refreshToken } = refreshTokenSchema.parse(req.body);
      res
        .status(200)
        .json(
          await this.auth.refresh(
            refreshToken,
            this.getRequestMetadata(req),
          ),
        );
    } catch (error) {
      this.handleError(error, next);
    }
  };

  logout = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { refreshToken } = logoutSchema.parse(req.body);
      await this.auth.logout(refreshToken);
      res.status(204).send();
    } catch (error) {
      this.handleError(error, next);
    }
  };
}