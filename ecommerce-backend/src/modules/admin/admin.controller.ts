import { NextFunction, Request, Response } from "express";
import {
  AUTH_ERROR_MESSAGES,
  HTTP_STATUS,
  VALIDATION_ERROR_MESSAGES,
} from "../../common/constants";
import { badRequest, unauthorized } from "../../common/errors/http-errors";
import { AdminService } from "./admin.service";
import {
  CreateUserInput,
  ListUsersInput,
  UpdateAdminProfileInput,
  UpdateStatusInput,
  UpdateUserInput,
} from "./admin.validation";

export class AdminController {
  constructor(private readonly admins: AdminService) {}

  private getActor(req: Request) {
    if (!req.user?.id) {
      throw unauthorized(AUTH_ERROR_MESSAGES.AUTHENTICATION_REQUIRED);
    }
    return { id: req.user.id, roles: req.user.roles };
  }

  private getId(req: Request): string {
    const id = req.params.id;
    if (typeof id !== "string") {
      throw badRequest(VALIDATION_ERROR_MESSAGES.INVALID_ROUTE_PARAMETERS);
    }
    return id;
  }

  getProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(await this.admins.getProfile(this.getActor(req).id));
    } catch (error) {
      next(error);
    }
  };

  updateProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(
        await this.admins.updateProfile(
          this.getActor(req).id,
          req.body as UpdateAdminProfileInput,
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  listUsers = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(await this.admins.listUsers(req.query as unknown as ListUsersInput));
    } catch (error) {
      next(error);
    }
  };

  createUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res
        .status(HTTP_STATUS.CREATED)
        .json(
          await this.admins.createUser(
            req.body as CreateUserInput,
            this.getActor(req).id,
          ),
        );
    } catch (error) {
      next(error);
    }
  };

  getUserById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(await this.admins.getUserById(this.getId(req)));
    } catch (error) {
      next(error);
    }
  };

  updateUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(
        await this.admins.updateUser(
          this.getId(req),
          req.body as UpdateUserInput,
          this.getActor(req).id,
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  updateUserStatus = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      res.json(
        await this.admins.updateUserStatus(
          this.getId(req),
          req.body as UpdateStatusInput,
          this.getActor(req).id,
        ),
      );
    } catch (error) {
      next(error);
    }
  };

  deleteUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(
        await this.admins.deleteUser(
          this.getId(req),
          this.getActor(req).id,
        ),
      );
    } catch (error) {
      next(error);
    }
  };
}
