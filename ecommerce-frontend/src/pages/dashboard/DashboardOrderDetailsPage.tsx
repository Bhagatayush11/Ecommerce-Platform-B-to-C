import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "../../components/common/Button";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { Modal } from "../../components/common/Modal";
import { Toast } from "../../components/common/Toast";
import { CancelOrderModal } from "../../components/orders/CancelOrderModal";
import { OrderDetails } from "../../components/orders/OrderDetails";
import { ADMIN_PERMISSIONS } from "../../constants/admin.constants";
import {
  CANCELLABLE_ORDER_STATUSES,
  ORDER_CONSTANTS,
  ORDER_MESSAGES,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TRANSITIONS,
} from "../../constants/orders.constants";
import {
  useAdminOrderById,
  useCancelAdminOrder,
  useUpdateAdminOrderStatus,
} from "../../hooks/useOrders";
import { updateOrderStatusSchema } from "../../schemas/orders.schema";
import { useAuthStore } from "../../store/auth.store";
import type { OrderStatus } from "../../types/orders";
import { toApiError } from "../../utils/api-error";

export function DashboardOrderDetailsPage() {
  const { orderId = "" } = useParams();
  const user = useAuthStore((state) => state.user);
  const canUpdateOrders = (user?.roles ?? []).some(({ role }) =>
    role.permissions.some(({ key }) => key === ADMIN_PERMISSIONS.ORDERS_UPDATE),
  );

  const orderQuery = useAdminOrderById(orderId);
  const updateStatus = useUpdateAdminOrderStatus();
  const cancelOrder = useCancelAdminOrder();

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [selectedNextStatus, setSelectedNextStatus] = useState<OrderStatus | "">(
    "",
  );
  const [statusReason, setStatusReason] = useState("");
  const [statusError, setStatusError] = useState<string | null>(null);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const order = orderQuery.data;
  const availableTransitions = order
    ? ORDER_STATUS_TRANSITIONS[order.status].filter(
        (status) => status !== "CANCELLED",
      )
    : [];

  function openStatusModal(nextStatus: OrderStatus) {
    setSelectedNextStatus(nextStatus);
    setStatusReason("");
    setStatusError(null);
    setStatusModalOpen(true);
  }

  async function handleConfirmStatusUpdate(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (!orderId || !selectedNextStatus || updateStatus.isPending) return;
    setStatusError(null);

    const candidate = statusReason.trim()
      ? { status: selectedNextStatus, reason: statusReason.trim() }
      : { status: selectedNextStatus };
    const parsed = updateOrderStatusSchema.safeParse(candidate);
    if (!parsed.success) {
      setStatusError(
        parsed.error.issues[0]?.message ?? "Invalid status update.",
      );
      return;
    }

    try {
      await updateStatus.mutateAsync({
        orderId,
        status: parsed.data.status,
        reason: parsed.data.reason,
      });
      setStatusModalOpen(false);
      setToastMessage(ORDER_MESSAGES.STATUS_UPDATE_SUCCESS);
    } catch (error) {
      setStatusError(toApiError(error).message);
    }
  }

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
    <div className="space-y-6">
      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />

      <div>
        <Link
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          to="/dashboard/orders"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span>Back to Order Management</span>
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
              canUpdateOrders ? (
                <>
                  {availableTransitions.map((nextStatus) => (
                    <Button
                      key={nextStatus}
                      onClick={() => openStatusModal(nextStatus)}
                      size="sm"
                      variant={
                        nextStatus === "FAILED" ? "secondary" : "primary"
                      }
                    >
                      Mark as {ORDER_STATUS_LABELS[nextStatus]}
                    </Button>
                  ))}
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
                </>
              ) : null
            }
            customer={order.customer}
            order={order}
            showSku
          />

          <Modal
            onClose={() => {
              if (!updateStatus.isPending) setStatusModalOpen(false);
            }}
            open={statusModalOpen}
            title={
              selectedNextStatus
                ? `Update status to ${ORDER_STATUS_LABELS[selectedNextStatus]}`
                : "Update order status"
            }
          >
            <form className="space-y-4" onSubmit={handleConfirmStatusUpdate}>
              <p className="text-sm text-slate-600">
                Order <strong>#{order.orderNumber}</strong> will transition from{" "}
                <strong>{ORDER_STATUS_LABELS[order.status]}</strong> to{" "}
                <strong>
                  {selectedNextStatus
                    ? ORDER_STATUS_LABELS[selectedNextStatus]
                    : ""}
                </strong>
                .
              </p>

              <div>
                <label
                  className="block text-sm font-semibold text-slate-900"
                  htmlFor="admin-status-reason"
                >
                  Reason{" "}
                  <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <textarea
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  id="admin-status-reason"
                  maxLength={ORDER_CONSTANTS.CANCELLATION_REASON_MAX_LENGTH}
                  onChange={(event) => setStatusReason(event.target.value)}
                  placeholder="Optional note for status history"
                  rows={3}
                  value={statusReason}
                />
              </div>

              {statusError && <ErrorMessage message={statusError} />}

              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <Button
                  disabled={updateStatus.isPending}
                  onClick={() => setStatusModalOpen(false)}
                  variant="secondary"
                >
                  Cancel
                </Button>
                <Button loading={updateStatus.isPending} type="submit">
                  Confirm update
                </Button>
              </div>
            </form>
          </Modal>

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
    </div>
  );
}
