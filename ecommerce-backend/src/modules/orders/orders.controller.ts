import { NextFunction, Request, Response } from "express";
import {
  AUTH_ERROR_MESSAGES,
  HTTP_STATUS,
  ORDER_SUCCESS_MESSAGES,
} from "../../common/constants";
import { unauthorized } from "../../common/errors/http-errors";
import { OrderService } from "./orders.service";
import type {
  CancelOrderInput,
  CreateOrderInput,
  ListAdminOrdersInput,
  ListMyOrdersInput,
  ListOrderAuditLogsInput,
  OrderHistoryQueryInput,
  OrderParams,
  UpdateOrderStatusInput,
} from "./orders.validation";

export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  private getUserId(req: Request): string {
    if (!req.user?.id) {
      throw unauthorized(AUTH_ERROR_MESSAGES.AUTHENTICATION_REQUIRED);
    }
    return req.user.id;
  }

  createOrder = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const order = await this.orderService.createOrderFromCart(
        this.getUserId(req),
        req.body as CreateOrderInput,
      );
      res.status(HTTP_STATUS.CREATED).json({
        message: ORDER_SUCCESS_MESSAGES.CREATED,
        data: order,
      });
    } catch (error) {
      next(error);
    }
  };

  listMyOrders = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.orderService.listMyOrders(
        this.getUserId(req),
        req.query as unknown as ListMyOrdersInput,
      );
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  getMyOrderById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { orderId } = req.params as unknown as OrderParams;
      const order = await this.orderService.getMyOrderById(
        this.getUserId(req),
        orderId,
      );
      res.status(HTTP_STATUS.OK).json(order);
    } catch (error) {
      next(error);
    }
  };

  getMyOrderHistory = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { orderId } = req.params as unknown as OrderParams;
      const result = await this.orderService.getMyOrderHistory(
        this.getUserId(req),
        orderId,
        req.query as unknown as OrderHistoryQueryInput,
      );
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  cancelMyOrder = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { orderId } = req.params as unknown as OrderParams;
      const order = await this.orderService.cancelMyOrder(
        this.getUserId(req),
        orderId,
        req.body as CancelOrderInput,
      );
      res.status(HTTP_STATUS.OK).json({
        message: ORDER_SUCCESS_MESSAGES.CANCELLED,
        data: order,
      });
    } catch (error) {
      next(error);
    }
  };

  listAdminOrders = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.orderService.listAllOrders(
        req.query as unknown as ListAdminOrdersInput,
      );
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  listAdminOrderAuditLogs = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const result = await this.orderService.listAdminOrderAuditLogs(
        req.query as unknown as ListOrderAuditLogsInput,
      );
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  getAdminOrderById = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { orderId } = req.params as unknown as OrderParams;
      const order = await this.orderService.getAdminOrderById(orderId);
      res.status(HTTP_STATUS.OK).json(order);
    } catch (error) {
      next(error);
    }
  };

  getAdminOrderHistory = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { orderId } = req.params as unknown as OrderParams;
      const result = await this.orderService.getAdminOrderHistory(
        orderId,
        req.query as unknown as OrderHistoryQueryInput,
        this.getUserId(req),
      );
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  updateOrderStatus = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { orderId } = req.params as unknown as OrderParams;
      const order = await this.orderService.updateOrderStatus(
        orderId,
        req.body as UpdateOrderStatusInput,
        this.getUserId(req),
      );
      res.status(HTTP_STATUS.OK).json({
        message: ORDER_SUCCESS_MESSAGES.STATUS_UPDATED,
        data: order,
      });
    } catch (error) {
      next(error);
    }
  };

  cancelOrderAsAdmin = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { orderId } = req.params as unknown as OrderParams;
      const order = await this.orderService.cancelOrderAsAdmin(
        orderId,
        req.body as CancelOrderInput,
        this.getUserId(req),
      );
      res.status(HTTP_STATUS.OK).json({
        message: ORDER_SUCCESS_MESSAGES.CANCELLED,
        data: order,
      });
    } catch (error) {
      next(error);
    }
  };
}
