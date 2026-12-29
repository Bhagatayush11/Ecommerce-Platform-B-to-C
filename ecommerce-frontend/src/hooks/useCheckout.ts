import { useCallback, useRef, useState } from "react";
import type { OrderDetail } from "../types/orders";
import type { PaymentUiState } from "../types/checkout";
import { mapAttemptStatusToUiState } from "../types/checkout";
import type {
  PaymentCheckoutSession,
  PaymentDetail,
  PaymentProviderCode,
} from "../types/payment";

export function generateIdempotencyKey(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function useCheckout(initialOrder: OrderDetail | null = null) {
  const [order, setOrder] = useState<OrderDetail | null>(initialOrder);
  const [selectedProvider, setSelectedProvider] =
    useState<PaymentProviderCode | null>(null);
  const [paymentSession, setPaymentSession] =
    useState<PaymentCheckoutSession | null>(null);
  const [verifiedPayment, setVerifiedPayment] = useState<PaymentDetail | null>(
    null,
  );
  const [uiState, setUiState] = useState<PaymentUiState>("IDLE");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const lockSubmission = useCallback((): boolean => {
    if (inFlightRef.current) return false;
    inFlightRef.current = true;
    return true;
  }, []);

  const unlockSubmission = useCallback(() => {
    inFlightRef.current = false;
  }, []);

  const markCreating = useCallback(() => {
    setErrorMessage(null);
    setUiState("CREATING_PAYMENT");
  }, []);

  const markAwaitingAction = useCallback((session: PaymentCheckoutSession) => {
    setPaymentSession(session);
    setErrorMessage(null);
    setUiState("AWAITING_ACTION");
  }, []);

  const markProcessing = useCallback(() => {
    setErrorMessage(null);
    setUiState("PROCESSING");
  }, []);

  const markVerificationPending = useCallback((payment?: PaymentDetail) => {
    if (payment) setVerifiedPayment(payment);
    setErrorMessage(null);
    setUiState("VERIFICATION_PENDING");
  }, []);

  const markVerifiedResult = useCallback((payment: PaymentDetail) => {
    setVerifiedPayment(payment);
    setErrorMessage(
      payment.status === "FAILED" ? payment.failureReason : null,
    );
    setUiState(mapAttemptStatusToUiState(payment.status));
  }, []);

  const markFailed = useCallback((message: string) => {
    setErrorMessage(message);
    setUiState("FAILED");
  }, []);

  const markCancelled = useCallback((message: string) => {
    setErrorMessage(message);
    setUiState("CANCELLED");
  }, []);

  const resetForRetry = useCallback(() => {
    setPaymentSession(null);
    setVerifiedPayment(null);
    setErrorMessage(null);
    setUiState("IDLE");
    inFlightRef.current = false;
  }, []);

  return {
    order,
    setOrder,
    selectedProvider,
    setSelectedProvider,
    paymentSession,
    verifiedPayment,
    uiState,
    errorMessage,
    lockSubmission,
    unlockSubmission,
    markCreating,
    markAwaitingAction,
    markProcessing,
    markVerificationPending,
    markVerifiedResult,
    markFailed,
    markCancelled,
    resetForRetry,
  };
}
