import { NextFunction, Request, Response } from "express";
import {
  AUTH_ERROR_MESSAGES,
  HTTP_STATUS,
  INVENTORY_SUCCESS_MESSAGES,
} from "../../common/constants";
import { unauthorized } from "../../common/errors/http-errors";
import { InventoryService } from "./inventory.service";
import type {
  AddStockInput,
  AdjustStockInput,
  InventoryProductParams,
  InventoryVariantParams,
  ListInventoryInput,
  ListInventoryTransactionsInput,
  LowStockInventoryInput,
  ProductHistoryQueryInput,
  RemoveStockInput,
} from "./inventory.validation";

export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  private getAdminId(req: Request): string {
    if (!req.user?.id) {
      throw unauthorized(AUTH_ERROR_MESSAGES.AUTHENTICATION_REQUIRED);
    }
    return req.user.id;
  }

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.inventory.list(
        req.query as unknown as ListInventoryInput,
      );
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  getLowStock = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.inventory.getLowStock(
        req.query as unknown as LowStockInventoryInput,
      );
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  listTransactions = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const result = await this.inventory.getHistory(
        req.query as unknown as ListInventoryTransactionsInput,
      );
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  getByVariantId = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { variantId } = req.params as unknown as InventoryVariantParams;
      const result = await this.inventory.getByVariantId(variantId);
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  getVariantHistory = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { variantId } = req.params as unknown as InventoryVariantParams;
      const result = await this.inventory.getVariantHistory(
        variantId,
        req.query as unknown as ProductHistoryQueryInput,
      );
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  addVariantStock = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { variantId } = req.params as unknown as InventoryVariantParams;
      const result = await this.inventory.addVariantStock(
        variantId,
        req.body as AddStockInput,
        this.getAdminId(req),
      );
      res.status(HTTP_STATUS.OK).json({
        message: INVENTORY_SUCCESS_MESSAGES.STOCK_ADDED,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  removeVariantStock = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { variantId } = req.params as unknown as InventoryVariantParams;
      const result = await this.inventory.removeVariantStock(
        variantId,
        req.body as RemoveStockInput,
        this.getAdminId(req),
      );
      res.status(HTTP_STATUS.OK).json({
        message: INVENTORY_SUCCESS_MESSAGES.STOCK_REMOVED,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  adjustVariantStock = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { variantId } = req.params as unknown as InventoryVariantParams;
      const result = await this.inventory.adjustVariantStock(
        variantId,
        req.body as AdjustStockInput,
        this.getAdminId(req),
      );
      res.status(HTTP_STATUS.OK).json({
        message: INVENTORY_SUCCESS_MESSAGES.STOCK_ADJUSTED,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  getByProductId = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { productId } = req.params as unknown as InventoryProductParams;
      const result = await this.inventory.getByProductId(productId);
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  getProductHistory = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { productId } = req.params as unknown as InventoryProductParams;
      const result = await this.inventory.getProductHistory(
        productId,
        req.query as unknown as ProductHistoryQueryInput,
      );
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  addStock = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { productId } = req.params as unknown as InventoryProductParams;
      const result = await this.inventory.addStock(
        productId,
        req.body as AddStockInput,
        this.getAdminId(req),
      );
      res.status(HTTP_STATUS.OK).json({
        message: INVENTORY_SUCCESS_MESSAGES.STOCK_ADDED,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  removeStock = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { productId } = req.params as unknown as InventoryProductParams;
      const result = await this.inventory.removeStock(
        productId,
        req.body as RemoveStockInput,
        this.getAdminId(req),
      );
      res.status(HTTP_STATUS.OK).json({
        message: INVENTORY_SUCCESS_MESSAGES.STOCK_REMOVED,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  adjustStock = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { productId } = req.params as unknown as InventoryProductParams;
      const result = await this.inventory.adjustStock(
        productId,
        req.body as AdjustStockInput,
        this.getAdminId(req),
      );
      res.status(HTTP_STATUS.OK).json({
        message: INVENTORY_SUCCESS_MESSAGES.STOCK_ADJUSTED,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };
}
