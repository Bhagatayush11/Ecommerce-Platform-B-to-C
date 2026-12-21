import { AlertTriangle, ArrowRight, ShieldCheck } from "lucide-react";
import { CART_MESSAGES } from "../../constants/cart.constants";
import type { Cart } from "../../types/cart";
import { formatPrice } from "../../utils/format-price";
import { Button } from "../common/Button";

interface CartSummaryProps {
  cart: Cart;
  hasUnpurchasableItems: boolean;
  isBusy: boolean;
  onCheckout: () => void;
}

export function CartSummary({
  cart,
  hasUnpurchasableItems,
  isBusy,
  onCheckout,
}: CartSummaryProps) {
  const canCheckout = cart.items.length > 0 && !hasUnpurchasableItems && !isBusy;

  return (
    <aside
      aria-label="Order summary"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:sticky lg:top-28"
    >
      <h2 className="text-lg font-semibold tracking-tight text-slate-950">
        Order Summary
      </h2>

      <dl className="mt-5 space-y-3 border-b border-slate-200 pb-5 text-sm">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-slate-600">
            Items ({cart.totalItems})
          </dt>
          <dd className="font-medium tabular-nums text-slate-900">
            {formatPrice(cart.subtotal)}
          </dd>
        </div>
      </dl>

      <div className="mt-5 flex items-baseline justify-between gap-4">
        <span className="text-base font-semibold text-slate-950">Total</span>
        <span className="text-2xl font-bold tabular-nums text-emerald-950">
          {formatPrice(cart.totalAmount)}
        </span>
      </div>

      {hasUnpurchasableItems && (
        <div
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900"
          role="alert"
        >
          <AlertTriangle
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-amber-700"
          />
          <p>{CART_MESSAGES.UNAVAILABLE_CHECKOUT_WARNING}</p>
        </div>
      )}

      <Button
        className="mt-6 w-full"
        disabled={!canCheckout}
        onClick={onCheckout}
        size="lg"
      >
        <span>{CART_MESSAGES.CHECKOUT_BUTTON}</span>
        <ArrowRight aria-hidden="true" className="size-4" />
      </Button>

      <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500">
        <ShieldCheck aria-hidden="true" className="size-4 text-emerald-800" />
        <span>Prices and availability verified at checkout</span>
      </div>
    </aside>
  );
}
