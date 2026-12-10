import { NextFunction, Request, Response } from "express";
import { AuthService } from "./auth.service";
import {
  LoginInput,
  RefreshTokenInput,
  RegisterInput,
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

  register = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = req.body as RegisterInput;
      res
        .status(201)
        .json(await this.auth.register(input, this.getRequestMetadata(req)));
    } catch (error) {
      next(error);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = req.body as LoginInput;
      res
        .status(200)
        .json(await this.auth.login(input, this.getRequestMetadata(req)));
    } catch (error) {
      next(error);
    }
  };

  refresh = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { refreshToken } = req.body as RefreshTokenInput;
      res
        .status(200)
        .json(
          await this.auth.refresh(
            refreshToken,
            this.getRequestMetadata(req),
          ),
        );
    } catch (error) {
      next(error);
    }
  };

  logout = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { refreshToken } = req.body as RefreshTokenInput;
      await this.auth.logout(refreshToken);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };
}