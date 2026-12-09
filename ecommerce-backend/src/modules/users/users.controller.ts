import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import {
  createAddressSchema,
  createUserSchema,
  loginUserSchema,
  updateAddressSchema,
  updateProfileSchema,
} from "./users.validation";
import { UserService } from "./users.service";

type AuthenticatedRequest = Request & {
  user?: { id: string };
};

export class UserController {
  constructor(private readonly users: UserService) {}

  private getUserId(req: AuthenticatedRequest): string {
    const paramId = req.params.id;
    const id =
      req.user?.id ?? (typeof paramId === "string" ? paramId : undefined);
    if (!id) {
      throw new Error("Authentication required");
    }
    return id;
  }

  private getAddressId(req: AuthenticatedRequest): string {
    const addressId = req.params.addressId;
    if (typeof addressId !== "string") {
      throw new Error("Address ID is required");
    }
    return addressId;
  }

  private handleError(error: unknown, next: NextFunction) {
    if (error instanceof ZodError) {
      const validationError = Object.assign(new Error("Validation failed"), {
        status: 400,
        details: error.issues,
      });
      next(validationError);
      return;
    }
    next(error);
  }

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = createUserSchema.parse(req.body);
      res.status(201).json(await this.users.createUser(data));
    } catch (error) {
      this.handleError(error, next);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = loginUserSchema.parse(req.body);
      res.json(await this.users.login(data));
    } catch (error) {
      this.handleError(error, next);
    }
  };

  getProfile = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      res.json(await this.users.getCompleteProfile(this.getUserId(req)));
    } catch (error) {
      this.handleError(error, next);
    }
  };

  updateProfile = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const data = updateProfileSchema.parse(req.body);
      res.json(await this.users.updateProfile(this.getUserId(req), data));
    } catch (error) {
      this.handleError(error, next);
    }
  };

  getAddresses = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      res.json(await this.users.getAddresses(this.getUserId(req)));
    } catch (error) {
      this.handleError(error, next);
    }
  };

  createAddress = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const data = createAddressSchema.parse(req.body);
      res
        .status(201)
        .json(await this.users.createAddress(this.getUserId(req), data));
    } catch (error) {
      this.handleError(error, next);
    }
  };

  updateAddress = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const data = updateAddressSchema.parse(req.body);
      res.json(
        await this.users.updateAddress(
          this.getUserId(req),
          this.getAddressId(req),
          data,
        ),
      );
    } catch (error) {
      this.handleError(error, next);
    }
  };

  deleteAddress = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      await this.users.deleteAddress(
        this.getUserId(req),
        this.getAddressId(req),
      );
      res.status(204).send();
    } catch (error) {
      this.handleError(error, next);
    }
  };
}
