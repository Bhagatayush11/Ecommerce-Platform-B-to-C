import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AuthService } from "./auth.service";
import { loginSchema, registerSchema } from "./auth.validation";

export class AuthController {
  constructor(private readonly auth: AuthService) {}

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
      res.status(201).json(await this.auth.register(input));
    } catch (error) {
      this.handleError(error, next);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = loginSchema.parse(req.body);
      res.status(200).json(await this.auth.login(input));
    } catch (error) {
      this.handleError(error, next);
    }
  };
}