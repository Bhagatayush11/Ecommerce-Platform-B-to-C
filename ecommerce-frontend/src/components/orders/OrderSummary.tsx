import type { OrderDetail } from "../../types/orders";
import { formatPrice } from "../../utils/format-price";

interface OrderSummaryProps {
  order: Pick<
    OrderDetail,
    "subtotal" | "discountAmount" | "shippingAmount" | "totalAmount" | "currency"
  >;
}

export function OrderSummary({ order }: OrderSummaryProps) {
  const hasDiscount = Number(order.discountAmount) > 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-base font-semibold text-slate-950">Order summary</h2>
      <dl className="mt-4 space-y-3 border-b border-slate-200 pb-4 text-sm">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-slate-600">Subtotal</dt>
          <dd className="font-medium tabular-nums text-slate-900">
            {formatPrice(order.subtotal)}
          </dd>
        </div>
        {hasDiscount && (
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-600">Discount</dt>
            <dd className="font-medium tabular-nums text-emerald-800">
              -{formatPrice(order.discountAmount)}
            </dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-4">
          <dt className="text-slate-600">Shipping</dt>
          <dd className="font-medium tabular-nums text-slate-900">
            {formatPrice(order.shippingAmount)}
          </dd>
        </div>
      </dl>
      <div className="mt-4 flex items-baseline justify-between gap-4">
        <span className="text-base font-semibold text-slate-950">
          Total ({order.currency})
        </span>
        <span className="text-xl font-bold tabular-nums text-emerald-950">
          {formatPrice(order.totalAmount)}
        </span>
      </div>
    </div>
  );
}
