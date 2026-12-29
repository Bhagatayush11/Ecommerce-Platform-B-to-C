import { NextFunction, Request, Response } from "express";
import {
  AUTH_ERROR_MESSAGES,
  HTTP_STATUS,
  PAYMENT_SUCCESS_MESSAGES,
} from "../../common/constants";
import { unauthorized } from "../../common/errors/http-errors";
import { PaymentService } from "./payments.service";
import type {
  CreatePaymentInput,
  InitiateRefundRequestInput,
  ListAdminPaymentsInput,
  ListPaymentAuditLogsInput,
  PaymentOrderParams,
  PaymentParams,
  VerifyPaymentInput,
} from "./payments.validation";

export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  private getUserId(req: Request): string {
    if (!req.user?.id) {
      throw unauthorized(AUTH_ERROR_MESSAGES.AUTHENTICATION_REQUIRED);
    }
    return req.user.id;
  }

  listAvailableProviders = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const providers = this.paymentService.listAvailableProviders();
      res.status(HTTP_STATUS.OK).json({ data: providers });
    } catch (error) {
      next(error);
    }
  };

  createPayment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.paymentService.createPayment(
        this.getUserId(req),
        req.body as CreatePaymentInput,
      );
      res.status(HTTP_STATUS.CREATED).json({
        message: PAYMENT_SUCCESS_MESSAGES.INITIATED,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  getMyPaymentById = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { paymentId } = req.params as unknown as PaymentParams;
      const payment = await this.paymentService.getMyPaymentById(
        this.getUserId(req),
        paymentId,
      );
      res.status(HTTP_STATUS.OK).json(payment);
    } catch (error) {
      next(error);
    }
  };

  verifyPayment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { paymentId } = req.params as unknown as PaymentParams;
      const payment = await this.paymentService.verifyCheckoutPayment(
        this.getUserId(req),
        paymentId,
        req.body as VerifyPaymentInput,
      );
      res.status(HTTP_STATUS.OK).json({
        message: PAYMENT_SUCCESS_MESSAGES.VERIFIED,
        data: payment,
      });
    } catch (error) {
      next(error);
    }
  };

  listMyOrderPayments = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { orderId } = req.params as unknown as PaymentOrderParams;
      const payments = await this.paymentService.listMyOrderPayments(
        this.getUserId(req),
        orderId,
      );
      res.status(HTTP_STATUS.OK).json({ data: payments });
    } catch (error) {
      next(error);
    }
  };

  listAdminPayments = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const result = await this.paymentService.listAdminPayments(
        req.query as unknown as ListAdminPaymentsInput,
      );
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  listAdminPaymentAuditLogs = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const result = await this.paymentService.listAdminPaymentAuditLogs(
        req.query as unknown as ListPaymentAuditLogsInput,
      );
      res.status(HTTP_STATUS.OK).json(result);
    } catch (error) {
      next(error);
    }
  };

  getAdminPaymentById = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { paymentId } = req.params as unknown as PaymentParams;
      const payment = await this.paymentService.getAdminPaymentById(paymentId);
      res.status(HTTP_STATUS.OK).json(payment);
    } catch (error) {
      next(error);
    }
  };

  initiateRefund = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { paymentId } = req.params as unknown as PaymentParams;
      const refund = await this.paymentService.initiateRefund(
        paymentId,
        req.body as InitiateRefundRequestInput,
        this.getUserId(req),
      );
      res.status(HTTP_STATUS.CREATED).json({
        message: PAYMENT_SUCCESS_MESSAGES.REFUND_ISSUED,
        data: refund,
      });
    } catch (error) {
      next(error);
    }
  };

  listRefundsForPayment = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { paymentId } = req.params as unknown as PaymentParams;
      const refunds = await this.paymentService.listRefundsForPayment(paymentId);
      res.status(HTTP_STATUS.OK).json({ data: refunds });
    } catch (error) {
      next(error);
    }
  };

  reconcilePayments = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const summary = await this.paymentService.reconcilePayments();
      res.status(HTTP_STATUS.OK).json({
        message: PAYMENT_SUCCESS_MESSAGES.RECONCILED,
        data: summary,
      });
    } catch (error) {
      next(error);
    }
  };
}
