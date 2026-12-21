import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from "../../constants/orders.constants";
import type { OrderStatus, PaymentStatus } from "../../types/orders";

const orderStatusStyles: Readonly<Record<OrderStatus, string>> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-900",
  CONFIRMED: "border-emerald-200 bg-emerald-50 text-emerald-900",
  PROCESSING: "border-sky-200 bg-sky-50 text-sky-900",
  SHIPPED: "border-indigo-200 bg-indigo-50 text-indigo-900",
  OUT_FOR_DELIVERY: "border-violet-200 bg-violet-50 text-violet-900",
  DELIVERED: "border-emerald-300 bg-emerald-100 text-emerald-950",
  CANCELLED: "border-slate-200 bg-slate-100 text-slate-700",
  FAILED: "border-rose-200 bg-rose-50 text-rose-800",
};

const paymentStatusStyles: Readonly<Record<PaymentStatus, string>> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-900",
  PAID: "border-emerald-200 bg-emerald-50 text-emerald-900",
  FAILED: "border-rose-200 bg-rose-50 text-rose-800",
  REFUNDED: "border-slate-200 bg-slate-100 text-slate-700",
  PARTIALLY_REFUNDED: "border-sky-200 bg-sky-50 text-sky-900",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${orderStatusStyles[status]}`}
    >
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${paymentStatusStyles[status]}`}
    >
      {PAYMENT_STATUS_LABELS[status]}
    </span>
  );
}
