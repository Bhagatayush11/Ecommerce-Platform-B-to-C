import { NextFunction, Request, Response } from "express";
import { UserService } from "./users.service";
import {
  AddressParams,
  CreateAddressInput,
  UpdateAddressInput,
  UpdateProfileInput,
} from "./users.validation";
import {
  badRequest,
  unauthorized,
} from "../../common/errors/http-errors";
import {
  ADDRESS_ERROR_MESSAGES,
  AUTH_ERROR_MESSAGES,
  ADDRESS_SUCCESS_MESSAGES,
  HTTP_STATUS,
} from "../../common/constants";

type AuthenticatedRequest = Request;

export class UserController {
  constructor(private readonly users: UserService) {}

  private getUserId(req: AuthenticatedRequest): string {
    if (!req.user?.id) {
      throw unauthorized(AUTH_ERROR_MESSAGES.AUTHENTICATION_REQUIRED);
    }
    return req.user.id;
  }

  private getAddressId(req: AuthenticatedRequest): string {
    const { addressId } = req.params as AddressParams;
    if (!addressId) {
      throw badRequest(ADDRESS_ERROR_MESSAGES.ID_REQUIRED);
    }
    return addressId;
  }

  private handleError(error: unknown, next: NextFunction) {
    next(error);
  }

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
      const data = req.body as UpdateProfileInput;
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

  getAddress = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      res.json(
        await this.users.getAddress(
          this.getUserId(req),
          this.getAddressId(req),
        ),
      );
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
      const data = req.body as CreateAddressInput;
      res
        .status(HTTP_STATUS.CREATED)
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
      const data = req.body as UpdateAddressInput;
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
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: ADDRESS_SUCCESS_MESSAGES.DELETED,
        data: null,
      });
    } catch (error) {
      this.handleError(error, next);
    }
  };
}
