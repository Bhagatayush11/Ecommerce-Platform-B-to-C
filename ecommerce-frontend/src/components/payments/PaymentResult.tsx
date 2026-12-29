import { PAYMENT_MESSAGES } from "../../constants/payment.constants";
import type { PaymentUiState } from "../../types/checkout";
import type { OrderDetail } from "../../types/orders";
import type { PaymentDetail } from "../../types/payment";
import { PaymentFailure } from "../checkout/PaymentFailure";
import { PaymentProcessing } from "../checkout/PaymentProcessing";
import { PaymentSuccess } from "../checkout/PaymentSuccess";

interface PaymentResultProps {
  uiState: PaymentUiState;
  payment?: PaymentDetail | null;
  order?: OrderDetail | null;
  errorMessage?: string | null;
  isRetrying?: boolean;
  onRetry?: () => void;
}

export function PaymentResult({
  uiState,
  payment,
  order,
  errorMessage,
  isRetrying = false,
  onRetry,
}: PaymentResultProps) {
  if (uiState === "PROCESSING" || uiState === "CREATING_PAYMENT") {
    return <PaymentProcessing />;
  }

  if (uiState === "VERIFICATION_PENDING") {
    return (
      <PaymentProcessing
        description={PAYMENT_MESSAGES.VERIFICATION_PENDING}
        title="Confirming your payment"
      />
    );
  }

  if (
    (uiState === "SUCCEEDED" ||
      uiState === "REFUNDED" ||
      uiState === "PARTIALLY_REFUNDED") &&
    payment
  ) {
    return <PaymentSuccess order={order} payment={payment} />;
  }

  return (
    <PaymentFailure
      canRetry={order ? order.paymentStatus !== "PAID" : true}
      isRetrying={isRetrying}
      message={
        errorMessage ??
        (uiState === "CANCELLED"
          ? PAYMENT_MESSAGES.PAYMENT_CANCELLED
          : PAYMENT_MESSAGES.PAYMENT_FAILED)
      }
      onRetry={onRetry}
      orderId={order?.id ?? payment?.orderId}
      orderNumber={order?.orderNumber}
      status={payment?.status}
    />
  );
}
