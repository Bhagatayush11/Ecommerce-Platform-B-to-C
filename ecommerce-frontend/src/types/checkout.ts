import type {
  PaymentAttemptStatus,
  PaymentCheckoutSession,
  PaymentDetail,
  PaymentProviderCode,
} from "./payment";
import type { OrderDetail } from "./orders";

export type PaymentUiState =
  | "IDLE"
  | "CREATING_PAYMENT"
  | "AWAITING_ACTION"
  | "PROCESSING"
  | "VERIFICATION_PENDING"
  | "SUCCEEDED"
  | "FAILED"
  | "CANCELLED"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED";

export interface CheckoutSessionState {
  order: OrderDetail | null;
  selectedProvider: PaymentProviderCode | null;
  paymentSession: PaymentCheckoutSession | null;
  verifiedPayment: PaymentDetail | null;
  uiState: PaymentUiState;
  errorMessage: string | null;
}

export function mapAttemptStatusToUiState(
  status: PaymentAttemptStatus,
): PaymentUiState {
  switch (status) {
    case "CAPTURED":
      return "SUCCEEDED";
    case "REFUNDED":
      return "REFUNDED";
    case "PARTIALLY_REFUNDED":
      return "PARTIALLY_REFUNDED";
    case "FAILED":
      return "FAILED";
    case "CANCELLED":
      return "CANCELLED";
    case "AUTHORIZED":
      return "VERIFICATION_PENDING";
    case "PENDING":
    case "CREATED":
    default:
      return "PROCESSING";
  }
}
