import { AlertCircle, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { PAYMENT_MESSAGES } from "../../constants/payment.constants";
import type { PaymentAttemptStatus } from "../../types/payment";
import { Button } from "../common/Button";
import { PaymentAttemptStatusBadge } from "./PaymentStatus";

interface PaymentFailureProps {
  orderId?: string | undefined;
  orderNumber?: string | undefined;
  status?: PaymentAttemptStatus | undefined;
  message?: string | null | undefined;
  canRetry?: boolean;
  isRetrying?: boolean;
  onRetry?: (() => void) | undefined;
}

export function PaymentFailure({
  orderId,
  orderNumber,
  status,
  message,
  canRetry = true,
  isRetrying = false,
  onRetry,
}: PaymentFailureProps) {
  return (
    <div className="rounded-3xl border border-rose-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-700">
          <AlertCircle aria-hidden="true" className="size-7" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            Payment not completed
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {message || PAYMENT_MESSAGES.PAYMENT_FAILED}
          </p>
        </div>
      </div>

      {(orderNumber || orderId || status) && (
        <dl className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm sm:grid-cols-2">
          {(orderNumber || orderId) && (
            <div>
              <dt className="text-slate-500">Order reference</dt>
              <dd className="mt-1 font-semibold text-slate-950">
                {orderNumber ?? orderId}
              </dd>
            </div>
          )}
          {status && (
            <div>
              <dt className="text-slate-500">Payment status</dt>
              <dd className="mt-1.5">
                <PaymentAttemptStatusBadge status={status} />
              </dd>
            </div>
          )}
        </dl>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        {canRetry &&
          (onRetry ? (
            <Button loading={isRetrying} onClick={onRetry}>
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>Retry Payment</span>
            </Button>
          ) : orderId ? (
            <Link
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-emerald-900 px-6 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              to={`/checkout?orderId=${encodeURIComponent(orderId)}`}
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>Retry Payment</span>
            </Link>
          ) : null)}
        {orderId && (
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-slate-300 px-6 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            to={`/orders/${orderId}`}
          >
            View Order
          </Link>
        )}
        <Link
          className="inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
          to="/orders"
        >
          My Orders
        </Link>
      </div>
    </div>
  );
}
