import type {
  PaymentAttemptStatusCode,
  PaymentProviderCode,
  RefundStatusCode,
} from "../../common/constants";
import type {
  CapturePaymentInput,
  CreatePaymentSessionInput,
  InitiateRefundInput,
  NormalizedWebhookEvent,
  PaymentSessionResult,
  ProviderPaymentDetails,
  ProviderRefundResult,
  VerifiedPaymentResult,
  VerifyCheckoutPaymentInput,
  VerifyWebhookInput,
} from "./payment.types";

export interface PaymentGateway {
  readonly provider: PaymentProviderCode;

  createPaymentSession(
    input: CreatePaymentSessionInput,
  ): Promise<PaymentSessionResult>;

  verifyCheckoutPayment(
    input: VerifyCheckoutPaymentInput,
  ): Promise<VerifiedPaymentResult>;

  verifyWebhookSignature(
    input: VerifyWebhookInput,
  ): Promise<NormalizedWebhookEvent>;

  capturePayment(input: CapturePaymentInput): Promise<ProviderPaymentDetails>;

  fetchPaymentDetails(
    providerPaymentId: string,
    currencyHint?: string,
  ): Promise<ProviderPaymentDetails>;

  initiateRefund(input: InitiateRefundInput): Promise<ProviderRefundResult>;

  fetchRefundDetails(
    providerRefundId: string,
    providerPaymentId?: string,
    currencyHint?: string,
  ): Promise<ProviderRefundResult>;

  normalizePaymentStatus(rawStatus: string): PaymentAttemptStatusCode;

  normalizeRefundStatus(rawStatus: string): RefundStatusCode;
}
