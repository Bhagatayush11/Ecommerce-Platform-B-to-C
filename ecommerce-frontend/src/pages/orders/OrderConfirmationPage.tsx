import { CheckCircle2 } from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "../../components/orders/OrderStatusBadge";
import { ORDER_MESSAGES } from "../../constants/orders.constants";
import { useMyOrderById } from "../../hooks/useOrders";
import type { OrderDetail } from "../../types/orders";
import { toApiError } from "../../utils/api-error";
import { formatPrice } from "../../utils/format-price";

interface ConfirmationLocationState {
  order?: OrderDetail;
}

export function OrderConfirmationPage() {
  const { orderId = "" } = useParams();
  const location = useLocation();
  const state = location.state as ConfirmationLocationState | null;
  const orderFromState =
    state?.order && state.order.id === orderId ? state.order : null;
  const orderQuery = useMyOrderById(orderId);
  const order = orderQuery.data ?? orderFromState;

  return (
    <section className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      {!order && orderQuery.isPending ? (
        <LoadingState label="Loading your order confirmation" />
      ) : !order && orderQuery.isError ? (
        <ErrorMessage
          message={toApiError(orderQuery.error).message}
          onRetry={() => void orderQuery.refetch()}
        />
      ) : order ? (
        <div className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-900">
              <CheckCircle2 aria-hidden="true" className="size-7" />
            </span>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
                {ORDER_MESSAGES.ORDER_CREATED_TITLE}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {ORDER_MESSAGES.ORDER_CREATED_DESCRIPTION}
              </p>
            </div>
          </div>

          <dl className="mt-8 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Order number</dt>
              <dd className="mt-1 text-base font-semibold text-slate-950">
                {order.orderNumber}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Order total</dt>
              <dd className="mt-1 text-lg font-bold tabular-nums text-emerald-950">
                {formatPrice(order.totalAmount)}{" "}
                <span className="text-xs font-medium text-slate-500">
                  {order.currency}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Order status</dt>
              <dd className="mt-1.5">
                <OrderStatusBadge status={order.status} />
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Payment status</dt>
              <dd className="mt-1.5">
                <PaymentStatusBadge status={order.paymentStatus} />
              </dd>
            </div>
          </dl>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-emerald-900 px-6 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              to={`/orders/${order.id}`}
            >
              View Order Details
            </Link>
            <Link
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-slate-300 px-6 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              to="/products"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      ) : null}
    </section>
  );
}
