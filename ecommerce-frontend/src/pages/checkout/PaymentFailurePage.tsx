import { useLocation, useSearchParams } from "react-router-dom";
import { PaymentFailure } from "../../components/checkout/PaymentFailure";
import { LoadingState } from "../../components/common/LoadingState";
import { useMyOrderById } from "../../hooks/useOrders";
import { useMyPaymentById } from "../../hooks/usePayment";

interface FailureLocationState {
  message?: string;
}

export function PaymentFailurePage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const state = location.state as FailureLocationState | null;

  const paymentId = searchParams.get("paymentId") ?? "";
  const orderIdFromUrl = searchParams.get("orderId") ?? "";

  const paymentQuery = useMyPaymentById(paymentId);
  const resolvedOrderId = paymentQuery.data?.orderId ?? orderIdFromUrl;
  const orderQuery = useMyOrderById(resolvedOrderId);

  if (paymentId && paymentQuery.isPending) {
    return (
      <section className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <LoadingState label="Retrieving payment status" />
      </section>
    );
  }

  const order = orderQuery.data;
  const payment = paymentQuery.data;
  const canRetry = order ? order.paymentStatus !== "PAID" : Boolean(resolvedOrderId);

  return (
    <section className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
      <PaymentFailure
        canRetry={canRetry}
        message={payment?.failureReason ?? state?.message}
        orderId={resolvedOrderId || undefined}
        orderNumber={order?.orderNumber}
        status={payment?.status}
      />
    </section>
  );
}
