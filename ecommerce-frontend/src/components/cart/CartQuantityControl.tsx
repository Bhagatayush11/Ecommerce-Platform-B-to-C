import { Minus, Plus } from "lucide-react";
import { CART_CONSTANTS } from "../../constants/cart.constants";

interface CartQuantityControlProps {
  quantity: number;
  maxQuantity?: number;
  disabled?: boolean;
  onChange: (nextQuantity: number) => void;
  itemName: string;
}

export function CartQuantityControl({
  quantity,
  maxQuantity = CART_CONSTANTS.MAX_ITEM_QUANTITY,
  disabled = false,
  onChange,
  itemName,
}: CartQuantityControlProps) {
  const effectiveMax = Math.max(
    0,
    Math.min(CART_CONSTANTS.MAX_ITEM_QUANTITY, maxQuantity),
  );
  const canDecrease =
    !disabled && quantity > CART_CONSTANTS.MIN_ITEM_QUANTITY;
  const canIncrease = !disabled && quantity < effectiveMax;

  return (
    <div
      aria-label={`Quantity for ${itemName}`}
      className="inline-flex items-center rounded-full border border-slate-300 bg-white p-0.5"
      role="group"
    >
      <button
        aria-label={`Decrease quantity of ${itemName}`}
        className="flex size-8 items-center justify-center rounded-full text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-700"
        disabled={!canDecrease}
        onClick={() => onChange(quantity - 1)}
        type="button"
      >
        <Minus aria-hidden="true" className="size-3.5" />
      </button>
      <span
        aria-live="polite"
        className="min-w-9 text-center text-sm font-semibold tabular-nums text-slate-900"
      >
        {quantity}
      </span>
      <button
        aria-label={`Increase quantity of ${itemName}`}
        className="flex size-8 items-center justify-center rounded-full text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-700"
        disabled={!canIncrease}
        onClick={() => onChange(quantity + 1)}
        type="button"
      >
        <Plus aria-hidden="true" className="size-3.5" />
      </button>
    </div>
  );
}
