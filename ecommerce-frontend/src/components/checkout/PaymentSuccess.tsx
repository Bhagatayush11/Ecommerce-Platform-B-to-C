import { CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import {
  PAYMENT_MESSAGES,
  PAYMENT_PROVIDER_METADATA,
} from "../../constants/payment.constants";
import type { OrderDetail } from "../../types/orders";
import type { PaymentDetail } from "../../types/payment";
import { formatPrice } from "../../utils/format-price";
import { OrderStatusBadge } from "../orders/OrderStatusBadge";
import { PaymentAttemptStatusBadge } from "./PaymentStatus";

interface PaymentSuccessProps {
  payment: PaymentDetail;
  order?: OrderDetail | null | undefined;
}

export function PaymentSuccess({ payment, order }: PaymentSuccessProps) {
  const paidDate = payment.capturedAt ?? payment.updatedAt ?? payment.createdAt;
  const formattedDate = new Date(paidDate).toLocaleString();

  return (
    <div className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-900">
          <CheckCircle2 aria-hidden="true" className="size-7" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            {PAYMENT_MESSAGES.PAYMENT_SUCCESS_TITLE}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {PAYMENT_MESSAGES.PAYMENT_SUCCESS_DESCRIPTION}
          </p>
        </div>
      </div>

      <dl className="mt-8 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-slate-500">Order number</dt>
          <dd className="mt-1 text-base font-semibold text-slate-950">
            {order?.orderNumber ?? payment.orderId}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Payment reference</dt>
          <dd className="mt-1 break-all font-mono text-xs font-medium text-slate-900">
            {payment.providerPaymentId ?? payment.id}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Payment provider</dt>
          <dd className="mt-1 font-semibold text-slate-950">
            {PAYMENT_PROVIDER_METADATA[payment.provider].label}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Amount paid</dt>
          <dd className="mt-1 text-lg font-bold tabular-nums text-emerald-950">
            {formatPrice(
              Number(payment.capturedAmount) > 0
                ? payment.capturedAmount
                : payment.amount,
              payment.currency,
            )}{" "}
            <span className="text-xs font-medium text-slate-500">
              {payment.currency}
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Payment date</dt>
          <dd className="mt-1 font-medium text-slate-900">{formattedDate}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Payment status</dt>
          <dd className="mt-1.5">
            <PaymentAttemptStatusBadge status={payment.status} />
          </dd>
        </div>
        {order && (
          <div>
            <dt className="text-slate-500">Order status</dt>
            <dd className="mt-1.5">
              <OrderStatusBadge status={order.status} />
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-emerald-900 px-6 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          to={`/orders/${payment.orderId}`}
        >
          View Order
        </Link>
        <Link
          className="inline-flex min-h-11 items-center justify-center rounded-full border border-slate-300 px-6 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          to="/products"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}
