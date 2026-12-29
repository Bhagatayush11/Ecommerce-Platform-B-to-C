import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { PaymentProcessing } from "../../components/checkout/PaymentProcessing";
import { PaymentResult } from "../../components/payments/PaymentResult";
import { Button } from "../../components/common/Button";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import {
  PAYMENT_MESSAGES,
  TERMINAL_PAYMENT_STATUSES,
} from "../../constants/payment.constants";
import { useMyOrderById } from "../../hooks/useOrders";
import {
  usePaymentStatusPolling,
  useVerifyPayment,
} from "../../hooks/usePayment";
import { mapAttemptStatusToUiState } from "../../types/checkout";
import { toApiError } from "../../utils/api-error";

export function PaymentSuccessPage() {
  const [searchParams] = useSearchParams();
  const paymentId = searchParams.get("paymentId") ?? "";
  const orderIdFromUrl = searchParams.get("orderId") ?? "";
  const stripePaymentIntent = searchParams.get("payment_intent") ?? "";
  const verifiedOnceRef = useRef(false);

  const verifyPayment = useVerifyPayment();
  const pollingQuery = usePaymentStatusPolling({
    paymentId,
    enabled: Boolean(paymentId),
  });

  const payment = pollingQuery.data ?? null;
  const resolvedOrderId = payment?.orderId ?? orderIdFromUrl;
  const orderQuery = useMyOrderById(resolvedOrderId);

  // If redirected back from Stripe 3DS with payment_intent, verify strictly with backend once.
  useEffect(() => {
    if (
      !paymentId ||
      !stripePaymentIntent ||
      verifiedOnceRef.current ||
      !payment ||
      TERMINAL_PAYMENT_STATUSES.includes(payment.status)
    ) {
      return;
    }
    verifiedOnceRef.current = true;
    void verifyPayment.mutateAsync({
      paymentId,
      payload: { providerPaymentId: stripePaymentIntent },
    });
  }, [payment, paymentId, stripePaymentIntent, verifyPayment]);

  if (!paymentId) {
    return (
      <section className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <ErrorMessage message="No payment reference was provided. Please check your orders for the latest payment status." />
        <div className="mt-6">
          <Link
            className="inline-flex min-h-11 items-center rounded-full bg-emerald-900 px-6 text-sm font-semibold text-white hover:bg-emerald-800"
            to="/orders"
          >
            Go to My Orders
          </Link>
        </div>
      </section>
    );
  }

  if (pollingQuery.isPending && !payment) {
    return (
      <section className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <LoadingState label="Verifying your payment status with the server" />
      </section>
    );
  }

  if (pollingQuery.isError && !payment) {
    return (
      <section className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <ErrorMessage
          message={toApiError(pollingQuery.error).message}
          onRetry={() => pollingQuery.resetPolling()}
        />
      </section>
    );
  }

  if (!payment) return null;

  const isTerminal = TERMINAL_PAYMENT_STATUSES.includes(payment.status);
  if (!isTerminal) {
    return (
      <section className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <PaymentProcessing
          description={
            pollingQuery.exhausted
              ? "Your payment is still being confirmed by the provider. You can check again or view your order later."
              : PAYMENT_MESSAGES.VERIFICATION_PENDING
          }
          title="Payment verification pending"
        />
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {pollingQuery.exhausted && (
            <Button onClick={() => pollingQuery.resetPolling()}>
              Check Status Again
            </Button>
          )}
          <Link
            className="inline-flex min-h-11 items-center rounded-full border border-slate-300 px-6 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            to={`/orders/${payment.orderId}`}
          >
            View Order
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
      <PaymentResult
        errorMessage={payment.failureReason}
        order={orderQuery.data ?? null}
        payment={payment}
        uiState={mapAttemptStatusToUiState(payment.status)}
      />
    </section>
  );
}
