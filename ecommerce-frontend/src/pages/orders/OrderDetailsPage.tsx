import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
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
import { useCancelMyOrder, useMyOrderById } from "../../hooks/useOrders";
import { toApiError } from "../../utils/api-error";

export function OrderDetailsPage() {
  const { orderId = "" } = useParams();
  const orderQuery = useMyOrderById(orderId);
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
      ) : (
        <>
          <OrderDetails
            actions={
              CANCELLABLE_ORDER_STATUSES.includes(orderQuery.data.status) ? (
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
              ) : null
            }
            order={orderQuery.data}
          />

          <CancelOrderModal
            error={cancelError}
            isSubmitting={cancelOrder.isPending}
            onClose={() => setCancelModalOpen(false)}
            onConfirm={(reason) => void handleConfirmCancel(reason)}
            open={cancelModalOpen}
            orderNumber={orderQuery.data.orderNumber}
            paymentStatus={orderQuery.data.paymentStatus}
          />
        </>
      )}
    </section>
  );
}
