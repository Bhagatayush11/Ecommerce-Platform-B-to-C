import {
  HTTP_STATUS,
  PAYMENT_ERROR_MESSAGES,
  PAYMENT_PROVIDERS,
  type PaymentProviderCode,
} from "../../common/constants";
import { AppError } from "../../common/errors/app-error";
import { badRequest } from "../../common/errors/http-errors";
import { env } from "../../config/env";
import type { PaymentGateway } from "./payment.gateway";
import { PayPalGateway } from "./paypal.gateway";
import { RazorpayGateway } from "./razorpay.gateway";
import { StripeGateway } from "./stripe.gateway";

export class PaymentGatewayFactory {
  private readonly gateways = new Map<PaymentProviderCode, PaymentGateway>();

  constructor(customGateways?: Partial<Record<PaymentProviderCode, PaymentGateway>>) {
    if (customGateways) {
      for (const [provider, gateway] of Object.entries(customGateways)) {
        if (gateway) {
          this.gateways.set(provider as PaymentProviderCode, gateway);
        }
      }
      return;
    }

    if (
      env.RAZORPAY_KEY_ID &&
      env.RAZORPAY_KEY_SECRET &&
      env.RAZORPAY_WEBHOOK_SECRET
    ) {
      this.gateways.set(
        PAYMENT_PROVIDERS.RAZORPAY,
        new RazorpayGateway({
          keyId: env.RAZORPAY_KEY_ID,
          keySecret: env.RAZORPAY_KEY_SECRET,
          webhookSecret: env.RAZORPAY_WEBHOOK_SECRET,
        }),
      );
    }

    if (env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET) {
      this.gateways.set(
        PAYMENT_PROVIDERS.STRIPE,
        new StripeGateway({
          secretKey: env.STRIPE_SECRET_KEY,
          webhookSecret: env.STRIPE_WEBHOOK_SECRET,
          publishableKey: env.STRIPE_PUBLISHABLE_KEY,
        }),
      );
    }

    if (
      env.PAYPAL_CLIENT_ID &&
      env.PAYPAL_CLIENT_SECRET &&
      env.PAYPAL_WEBHOOK_ID
    ) {
      this.gateways.set(
        PAYMENT_PROVIDERS.PAYPAL,
        new PayPalGateway({
          clientId: env.PAYPAL_CLIENT_ID,
          clientSecret: env.PAYPAL_CLIENT_SECRET,
          webhookId: env.PAYPAL_WEBHOOK_ID,
          mode: env.PAYPAL_MODE,
        }),
      );
    }
  }

  getGateway(provider: PaymentProviderCode): PaymentGateway {
    if (!Object.values(PAYMENT_PROVIDERS).includes(provider)) {
      throw badRequest(PAYMENT_ERROR_MESSAGES.PROVIDER_NOT_SUPPORTED);
    }

    const gateway = this.gateways.get(provider);
    if (!gateway) {
      throw new AppError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        PAYMENT_ERROR_MESSAGES.PROVIDER_NOT_CONFIGURED,
      );
    }

    return gateway;
  }

  isConfigured(provider: PaymentProviderCode): boolean {
    return this.gateways.has(provider);
  }

  getEnabledProviders(): PaymentProviderCode[] {
    return Array.from(this.gateways.keys());
  }
}
