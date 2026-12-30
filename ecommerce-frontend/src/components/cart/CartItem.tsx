import { AlertCircle, ImageOff, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { CART_CONSTANTS } from "../../constants/cart.constants";
import type { CartItem as CartItemType } from "../../types/cart";
import { formatPrice } from "../../utils/format-price";
import { CartQuantityControl } from "./CartQuantityControl";

interface CartItemProps {
  item: CartItemType;
  isUpdating: boolean;
  isRemoving: boolean;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
}

function getAvailabilityBadge(item: CartItemType): {
  label: string;
  className: string;
} | null {
  switch (item.availabilityStatus) {
    case "UNAVAILABLE":
      return {
        label: "Currently unavailable",
        className: "border-rose-200 bg-rose-50 text-rose-800",
      };
    case "OUT_OF_STOCK":
      return {
        label: "Out of stock",
        className: "border-rose-200 bg-rose-50 text-rose-800",
      };
    case "INSUFFICIENT_STOCK":
      return {
        label:
          item.availableStock !== null
            ? `Only ${item.availableStock} left in stock`
            : "Insufficient stock",
        className: "border-amber-200 bg-amber-50 text-amber-900",
      };
    default:
      return null;
  }
}

export function CartItem({
  item,
  isUpdating,
  isRemoving,
  onUpdateQuantity,
  onRemove,
}: CartItemProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const badge = getAvailabilityBadge(item);
  const isBusy = isUpdating || isRemoving;
  const maxQuantity =
    item.availableStock !== null
      ? Math.min(CART_CONSTANTS.MAX_ITEM_QUANTITY, item.availableStock)
      : CART_CONSTANTS.MAX_ITEM_QUANTITY;
  const isQuantityDisabled =
    isBusy ||
    item.availabilityStatus === "UNAVAILABLE" ||
    item.availabilityStatus === "OUT_OF_STOCK";

  return (
    <article
      className={`rounded-2xl border bg-white p-4 transition sm:p-5 ${
        item.isPurchasable ? "border-slate-200" : "border-amber-200 bg-amber-50/20"
      } ${isRemoving ? "opacity-60" : ""}`}
    >
      <div className="flex gap-4 sm:gap-5">
        <div className="size-24 shrink-0 overflow-hidden rounded-xl border border-slate-100 bg-slate-100 sm:size-28">
          {item.imageUrl && !imageFailed ? (
            item.slug ? (
              <Link
                aria-label={`View ${item.productName}`}
                className="block size-full"
                to={`/products/${item.slug}`}
              >
                <img
                  alt={item.productName}
                  className="size-full object-cover"
                  loading="lazy"
                  onError={() => setImageFailed(true)}
                  src={item.imageUrl}
                />
              </Link>
            ) : (
              <img
                alt={item.productName}
                className="size-full object-cover"
                loading="lazy"
                onError={() => setImageFailed(true)}
                src={item.imageUrl}
              />
            )
          ) : (
            <div className="flex size-full items-center justify-center bg-gradient-to-br from-slate-100 to-emerald-50 text-slate-400">
              <ImageOff
                aria-hidden="true"
                className="size-7"
                strokeWidth={1.5}
              />
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              {item.slug ? (
                <Link
                  className="line-clamp-2 text-base font-semibold text-slate-950 transition hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                  to={`/products/${item.slug}`}
                >
                  {item.productName}
                </Link>
              ) : (
                <h3 className="line-clamp-2 text-base font-semibold text-slate-950">
                  {item.productName}
                </h3>
              )}
              {item.variantLabel && (
                <p className="mt-1 text-xs font-medium text-emerald-800">
                  {item.variantLabel}
                  {item.sku ? ` · SKU ${item.sku}` : ""}
                </p>
              )}
              <p className="mt-1.5 text-sm font-medium text-slate-700">
                {formatPrice(item.unitPrice)}{" "}
                <span className="font-normal text-slate-500">each</span>
              </p>
            </div>

            <div className="sm:text-right">
              <p className="text-base font-bold tabular-nums text-slate-950">
                {formatPrice(item.subtotal)}
              </p>
              {item.availableStock !== null && item.isPurchasable && (
                <p className="mt-0.5 text-xs text-emerald-800">
                  {item.availableStock} in stock
                </p>
              )}
            </div>
          </div>

          {badge && (
            <div
              className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${badge.className}`}
              role="status"
            >
              <AlertCircle aria-hidden="true" className="size-3.5 shrink-0" />
              <span>{badge.label}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <CartQuantityControl
              disabled={isQuantityDisabled}
              itemName={item.productName}
              maxQuantity={maxQuantity}
              onChange={(nextQuantity) =>
                onUpdateQuantity(item.id, nextQuantity)
              }
              quantity={item.quantity}
            />

            <button
              aria-label={`Remove ${item.productName} from cart`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={isBusy}
              onClick={() => onRemove(item.id)}
              type="button"
            >
              <Trash2 aria-hidden="true" className="size-4" />
              <span>{isRemoving ? "Removing..." : "Remove"}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
