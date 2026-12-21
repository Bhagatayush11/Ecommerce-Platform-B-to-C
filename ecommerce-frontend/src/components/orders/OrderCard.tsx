import { ArrowRight, ImageOff } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { OrderSummary } from "../../types/orders";
import { formatPrice } from "../../utils/format-price";
import { OrderStatusBadge, PaymentStatusBadge } from "./OrderStatusBadge";

interface OrderCardProps {
  order: OrderSummary;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(date);
}

function PreviewThumbnail({
  src,
  alt,
}: {
  src: string | null;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span className="flex size-12 items-center justify-center rounded-xl border border-slate-100 bg-gradient-to-br from-slate-100 to-emerald-50 text-slate-400">
        <ImageOff aria-hidden="true" className="size-4" strokeWidth={1.5} />
      </span>
    );
  }

  return (
    <img
      alt={alt}
      className="size-12 rounded-xl border border-slate-100 bg-slate-100 object-cover"
      loading="lazy"
      onError={() => setFailed(true)}
      src={src}
    />
  );
}

export function OrderCard({ order }: OrderCardProps) {
  const totalItemCount = order.items.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
  const previewItems = order.items.slice(0, 4);
  const extraCount = Math.max(0, order.items.length - previewItems.length);

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 hover:shadow-md hover:shadow-slate-900/5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Order #{order.orderNumber}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Placed on {formatDate(order.createdAt)} · {totalItemCount}{" "}
            {totalItemCount === 1 ? "item" : "items"}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <OrderStatusBadge status={order.status} />
            <PaymentStatusBadge status={order.paymentStatus} />
          </div>
        </div>

        <div className="sm:text-right">
          <p className="text-xs text-slate-500">Total</p>
          <p className="mt-0.5 text-xl font-bold tabular-nums text-emerald-950">
            {formatPrice(order.totalAmount)}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          {previewItems.map((item) => (
            <PreviewThumbnail
              alt={item.productName}
              key={item.id}
              src={item.productImage}
            />
          ))}
          {extraCount > 0 && (
            <span className="flex size-12 items-center justify-center rounded-xl bg-slate-100 text-xs font-semibold text-slate-600">
              +{extraCount}
            </span>
          )}
        </div>

        <Link
          className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:border-emerald-900 hover:bg-emerald-50 hover:text-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          to={`/orders/${order.id}`}
        >
          <span>View Details</span>
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </article>
  );
}
