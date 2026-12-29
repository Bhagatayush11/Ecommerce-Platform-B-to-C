import { ArrowLeft, CreditCard } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { PaymentAttemptStatusBadge } from "../../components/checkout/PaymentStatus";
import { Button } from "../../components/common/Button";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { Toast } from "../../components/common/Toast";
import { CancelOrderModal } from "../../components/orders/CancelOrderModal";
import { OrderDetails } from "../../components/orders/OrderDetails";
import {
  CANCELLABLE_ORDER_STATUSES,
  ORDER_MESSAGES,
} from "../../constants/orders.constants";
import { PAYMENT_PROVIDER_METADATA } from "../../constants/payment.constants";
import { useCancelMyOrder, useMyOrderById } from "../../hooks/useOrders";
import { useMyOrderPayments } from "../../hooks/usePayment";
import { toApiError } from "../../utils/api-error";
import { formatPrice } from "../../utils/format-price";

export function OrderDetailsPage() {
  const { orderId = "" } = useParams();
  const orderQuery = useMyOrderById(orderId);
  const paymentsQuery = useMyOrderPayments(orderId);
  const cancelOrder = useCancelMyOrder();
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  async function handleConfirmCancel(reason?: string) {
    if (!orderId || cancelOrder.isPending) return;
    setCancelError(null);
    try {
      await cancelOrder.mutateAsync({ orderId, reason });
      setCancelModalOpen(false);
      setToastMessage(ORDER_MESSAGES.CANCEL_SUCCESS);
    } catch (error) {
      setCancelError(toApiError(error).message);
    }
  }

  const order = orderQuery.data;
  const canPay =
    order && order.status === "PENDING" && order.paymentStatus !== "PAID";

  return (
    <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />

      <div className="mb-6">
        <Link
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          to="/orders"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span>Back to My Orders</span>
        </Link>
      </div>

      {orderQuery.isPending ? (
        <LoadingState label="Loading order details" />
      ) : orderQuery.isError ? (
        <ErrorMessage
          message={toApiError(orderQuery.error).message}
          onRetry={() => void orderQuery.refetch()}
        />
      ) : order ? (
        <>
          <OrderDetails
            actions={
              <div className="flex flex-wrap gap-2">
                {canPay && (
                  <Link
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-emerald-900 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    to={`/checkout?orderId=${encodeURIComponent(order.id)}`}
                  >
                    <CreditCard aria-hidden="true" className="size-4" />
                    <span>
                      {order.paymentStatus === "FAILED"
                        ? "Retry Payment"
                        : "Complete Payment"}
                    </span>
                  </Link>
                )}
                {CANCELLABLE_ORDER_STATUSES.includes(order.status) && (
                  <Button
                    onClick={() => {
                      setCancelError(null);
                      setCancelModalOpen(true);
                    }}
                    size="sm"
                    variant="danger"
                  >
                    Cancel Order
                  </Button>
                )}
              </div>
            }
            order={order}
          />

          <section
            aria-labelledby="order-payment-history-heading"
            className="mt-8 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-900">
                <CreditCard aria-hidden="true" className="size-4" />
              </span>
              <div>
                <h2
                  className="text-lg font-semibold text-slate-950"
                  id="order-payment-history-heading"
                >
                  Payment History
                </h2>
                <p className="text-xs text-slate-500">
                  All payment attempts recorded for this order.
                </p>
              </div>
            </div>

            <div className="mt-5">
              {paymentsQuery.isPending ? (
                <LoadingState label="Loading payment history" />
              ) : paymentsQuery.isError ? (
                <ErrorMessage
                  message={toApiError(paymentsQuery.error).message}
                  onRetry={() => void paymentsQuery.refetch()}
                />
              ) : paymentsQuery.data.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
                  No payment attempts have been initiated for this order yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <th className="pb-3 pr-4">Reference</th>
                        <th className="pb-3 pr-4">Provider</th>
                        <th className="pb-3 pr-4">Amount</th>
                        <th className="pb-3 pr-4">Refunded</th>
                        <th className="pb-3 pr-4">Status</th>
                        <th className="pb-3">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paymentsQuery.data.map((payment) => (
                        <tr key={payment.id}>
                          <td className="py-3 pr-4 font-mono text-xs text-slate-700">
                            {payment.providerPaymentId ?? payment.id}
                          </td>
                          <td className="py-3 pr-4 font-medium text-slate-900">
                            {PAYMENT_PROVIDER_METADATA[payment.provider].label}
                          </td>
                          <td className="py-3 pr-4 font-semibold tabular-nums text-slate-900">
                            {formatPrice(payment.amount, payment.currency)}
                          </td>
                          <td className="py-3 pr-4 tabular-nums text-slate-600">
                            {Number(payment.refundedAmount) > 0
                              ? formatPrice(
                                  payment.refundedAmount,
                                  payment.currency,
                                )
                              : "—"}
                          </td>
                          <td className="py-3 pr-4">
                            <PaymentAttemptStatusBadge
                              status={payment.status}
                            />
                            {payment.failureReason && (
                              <p className="mt-1 max-w-xs text-xs text-rose-700">
                                {payment.failureReason}
                              </p>
                            )}
                          </td>
                          <td className="py-3 text-xs text-slate-500">
                            {new Date(payment.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <CancelOrderModal
            error={cancelError}
            isSubmitting={cancelOrder.isPending}
            onClose={() => setCancelModalOpen(false)}
            onConfirm={(reason) => void handleConfirmCancel(reason)}
            open={cancelModalOpen}
            orderNumber={order.orderNumber}
            paymentStatus={order.paymentStatus}
          />
        </>
      ) : null}
    </section>
  );
}
