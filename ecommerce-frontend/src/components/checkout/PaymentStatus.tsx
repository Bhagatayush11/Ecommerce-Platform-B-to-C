import {
  PAYMENT_ATTEMPT_STATUS_LABELS,
  REFUND_STATUS_LABELS,
} from "../../constants/payment.constants";
import type { PaymentAttemptStatus, RefundStatus } from "../../types/payment";

const attemptBadgeClasses: Record<PaymentAttemptStatus, string> = {
  CREATED: "bg-slate-100 text-slate-700 ring-slate-200",
  PENDING: "bg-amber-50 text-amber-900 ring-amber-200",
  AUTHORIZED: "bg-sky-50 text-sky-900 ring-sky-200",
  CAPTURED: "bg-emerald-50 text-emerald-900 ring-emerald-200",
  FAILED: "bg-rose-50 text-rose-800 ring-rose-200",
  CANCELLED: "bg-slate-100 text-slate-700 ring-slate-300",
  REFUNDED: "bg-purple-50 text-purple-900 ring-purple-200",
  PARTIALLY_REFUNDED: "bg-purple-50 text-purple-900 ring-purple-200",
};

const refundBadgeClasses: Record<RefundStatus, string> = {
  PENDING: "bg-amber-50 text-amber-900 ring-amber-200",
  PROCESSING: "bg-sky-50 text-sky-900 ring-sky-200",
  SUCCEEDED: "bg-emerald-50 text-emerald-900 ring-emerald-200",
  FAILED: "bg-rose-50 text-rose-800 ring-rose-200",
  CANCELLED: "bg-slate-100 text-slate-700 ring-slate-300",
};

export function PaymentAttemptStatusBadge({
  status,
}: {
  status: PaymentAttemptStatus;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${attemptBadgeClasses[status]}`}
    >
      {PAYMENT_ATTEMPT_STATUS_LABELS[status]}
    </span>
  );
}

export function RefundStatusBadge({ status }: { status: RefundStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${refundBadgeClasses[status]}`}
    >
      {REFUND_STATUS_LABELS[status]}
    </span>
  );
}
