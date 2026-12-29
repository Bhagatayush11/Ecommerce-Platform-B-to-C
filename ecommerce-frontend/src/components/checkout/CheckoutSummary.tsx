import { ImageOff, Lock } from "lucide-react";
import type { Cart } from "../../types/cart";
import type { OrderDetail } from "../../types/orders";
import { formatPrice } from "../../utils/format-price";
import { Button } from "../common/Button";

interface CheckoutSummaryProps {
  cart?: Cart | undefined;
  order?: OrderDetail | null | undefined;
  ctaLabel: string;
  ctaDisabled?: boolean;
  ctaLoading?: boolean;
  onCtaClick?: (() => void) | undefined;
  showCta?: boolean;
  helperNote?: string;
}

export function CheckoutSummary({
  cart,
  order,
  ctaLabel,
  ctaDisabled = false,
  ctaLoading = false,
  onCtaClick,
  showCta = true,
  helperNote,
}: CheckoutSummaryProps) {
  const currency = order?.currency ?? "INR";
  const subtotal = order?.subtotal ?? cart?.subtotal ?? "0.00";
  const discountAmount = order?.discountAmount ?? null;
  const shippingAmount = order?.shippingAmount ?? null;
  const totalAmount = order?.totalAmount ?? cart?.totalAmount ?? "0.00";
  const itemCount = order
    ? order.items.reduce((sum, item) => sum + item.quantity, 0)
    : (cart?.totalItems ?? 0);

  return (
    <aside
      aria-labelledby="checkout-summary-heading"
      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:sticky lg:top-28"
    >
      <h2
        className="text-lg font-semibold text-slate-950"
        id="checkout-summary-heading"
      >
        Order Summary
      </h2>
      {order && (
        <p className="mt-1 text-xs font-medium text-slate-500">
          Order #{order.orderNumber}
        </p>
      )}

      <ul className="mt-5 max-h-72 divide-y divide-slate-100 overflow-y-auto pr-1">
        {order
          ? order.items.map((item) => (
              <li className="flex items-center gap-3 py-3" key={item.id}>
                <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {item.productImage ? (
                    <img
                      alt={item.productName}
                      className="size-full object-cover"
                      src={item.productImage}
                    />
                  ) : (
                    <ImageOff
                      aria-hidden="true"
                      className="size-4 text-slate-400"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {item.productName}
                  </p>
                  <p className="text-xs text-slate-500">
                    Qty {item.quantity} × {formatPrice(item.unitPrice, currency)}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">
                  {formatPrice(item.subtotal, currency)}
                </span>
              </li>
            ))
          : cart?.items.map((item) => (
              <li className="flex items-center gap-3 py-3" key={item.id}>
                <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {item.imageUrl ? (
                    <img
                      alt={item.productName}
                      className="size-full object-cover"
                      src={item.imageUrl}
                    />
                  ) : (
                    <ImageOff
                      aria-hidden="true"
                      className="size-4 text-slate-400"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {item.productName}
                  </p>
                  <p className="text-xs text-slate-500">
                    Qty {item.quantity} × {formatPrice(item.unitPrice, currency)}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">
                  {formatPrice(item.subtotal, currency)}
                </span>
              </li>
            ))}
      </ul>

      <dl className="mt-5 space-y-2.5 border-t border-slate-200 pt-4 text-sm">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-slate-600">
            Subtotal ({itemCount} {itemCount === 1 ? "item" : "items"})
          </dt>
          <dd className="font-medium tabular-nums text-slate-900">
            {formatPrice(subtotal, currency)}
          </dd>
        </div>

        {discountAmount !== null && Number(discountAmount) > 0 && (
          <div className="flex items-center justify-between gap-4">
            <dt className="text-emerald-800">Discount</dt>
            <dd className="font-medium tabular-nums text-emerald-800">
              -{formatPrice(discountAmount, currency)}
            </dd>
          </div>
        )}

        {shippingAmount !== null && (
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-600">Shipping</dt>
            <dd className="font-medium tabular-nums text-slate-900">
              {Number(shippingAmount) === 0
                ? "Free"
                : formatPrice(shippingAmount, currency)}
            </dd>
          </div>
        )}

        <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-3">
          <dt className="text-base font-semibold text-slate-950">Total</dt>
          <dd className="text-lg font-bold tabular-nums text-emerald-950">
            {formatPrice(totalAmount, currency)}
            {order && (
              <span className="ml-1.5 text-xs font-medium text-slate-500">
                {currency}
              </span>
            )}
          </dd>
        </div>
      </dl>

      {!order && (
        <p className="mt-3 text-xs leading-5 text-slate-500">
          Authoritative pricing, discounts, shipping, and stock are calculated
          and verified by the server when your order is created.
        </p>
      )}

      {showCta && (
        <div className="mt-5">
          <Button
            className="w-full"
            disabled={ctaDisabled}
            loading={ctaLoading}
            onClick={onCtaClick}
            size="lg"
            type={onCtaClick ? "button" : "submit"}
          >
            {ctaLabel}
          </Button>
          {helperNote && (
            <p className="mt-2.5 text-center text-xs text-slate-500">
              {helperNote}
            </p>
          )}
        </div>
      )}

      <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-500">
        <Lock aria-hidden="true" className="size-3.5 text-emerald-800" />
        <span>Encrypted, server-verified payments</span>
      </div>
    </aside>
  );
}
