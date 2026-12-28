import { NextFunction, Request, Response } from "express";
import {
  HTTP_STATUS,
  PAYMENT_ERROR_MESSAGES,
  PAYMENT_PROVIDERS,
  type PaymentProviderCode,
} from "../../common/constants";
import { badRequest } from "../../common/errors/http-errors";
import { PaymentService } from "./payments.service";

export class PaymentWebhookController {
  constructor(private readonly paymentService: PaymentService) {}

  private handleProviderWebhook(provider: PaymentProviderCode) {
    return async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (!req.rawBody || req.rawBody.length === 0) {
          throw badRequest(PAYMENT_ERROR_MESSAGES.MISSING_RAW_BODY);
        }

        const result = await this.paymentService.processWebhook(provider, {
          rawBody: req.rawBody,
          headers: req.headers,
        });
        res.status(HTTP_STATUS.OK).json(result);
      } catch (error) {
        next(error);
      }
    };
  }

  razorpay = this.handleProviderWebhook(PAYMENT_PROVIDERS.RAZORPAY);
  stripe = this.handleProviderWebhook(PAYMENT_PROVIDERS.STRIPE);
  paypal = this.handleProviderWebhook(PAYMENT_PROVIDERS.PAYPAL);
}
