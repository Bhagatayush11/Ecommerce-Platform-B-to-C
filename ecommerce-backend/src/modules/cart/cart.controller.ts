import { NextFunction, Request, Response } from "express";
import {
  AUTH_ERROR_MESSAGES,
  CART_SUCCESS_MESSAGES,
  HTTP_STATUS,
} from "../../common/constants";
import { unauthorized } from "../../common/errors/http-errors";
import { CartService } from "./cart.service";
import type {
  AddCartItemInput,
  CartProductParams,
  UpdateCartItemInput,
} from "./cart.validation";

export class CartController {
  constructor(private readonly cartService: CartService) {}

  private getUserId(req: Request): string {
    if (!req.user?.id) {
      throw unauthorized(AUTH_ERROR_MESSAGES.AUTHENTICATION_REQUIRED);
    }
    return req.user.id;
  }

  getCart = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cart = await this.cartService.getCart(this.getUserId(req));
      res.status(HTTP_STATUS.OK).json(cart);
    } catch (error) {
      next(error);
    }
  };

  addItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cart = await this.cartService.addItem(
        this.getUserId(req),
        req.body as AddCartItemInput,
      );
      res.status(HTTP_STATUS.OK).json({
        message: CART_SUCCESS_MESSAGES.ITEM_ADDED,
        data: cart,
      });
    } catch (error) {
      next(error);
    }
  };

  updateItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { productId } = req.params as unknown as CartProductParams;
      const cart = await this.cartService.updateItemQuantity(
        this.getUserId(req),
        productId,
        req.body as UpdateCartItemInput,
      );
      res.status(HTTP_STATUS.OK).json({
        message: CART_SUCCESS_MESSAGES.ITEM_UPDATED,
        data: cart,
      });
    } catch (error) {
      next(error);
    }
  };

  removeItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { productId } = req.params as unknown as CartProductParams;
      const cart = await this.cartService.removeItem(
        this.getUserId(req),
        productId,
      );
      res.status(HTTP_STATUS.OK).json({
        message: CART_SUCCESS_MESSAGES.ITEM_REMOVED,
        data: cart,
      });
    } catch (error) {
      next(error);
    }
  };

  clearCart = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.cartService.clearCart(this.getUserId(req));
      res.status(HTTP_STATUS.OK).json({
        message: CART_SUCCESS_MESSAGES.CLEARED,
      });
    } catch (error) {
      next(error);
    }
  };
}
