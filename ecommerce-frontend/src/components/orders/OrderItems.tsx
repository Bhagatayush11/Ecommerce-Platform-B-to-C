import { ImageOff } from "lucide-react";
import { useState } from "react";
import type { OrderItem } from "../../types/orders";
import { formatPrice } from "../../utils/format-price";

interface OrderItemsProps {
  items: OrderItem[];
  showSku?: boolean;
}

function OrderItemImage({
  src,
  alt,
}: {
  src: string | null;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-100 to-emerald-50 text-slate-400 sm:size-20">
        <ImageOff aria-hidden="true" className="size-5" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <img
      alt={alt}
      className="size-16 shrink-0 rounded-xl border border-slate-100 bg-slate-100 object-cover sm:size-20"
      loading="lazy"
      onError={() => setFailed(true)}
      src={src}
    />
  );
}

export function OrderItems({ items, showSku = false }: OrderItemsProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-base font-semibold text-slate-950">
        Items ordered ({items.reduce((sum, item) => sum + item.quantity, 0)})
      </h2>

      <ul className="mt-4 divide-y divide-slate-100">
        {items.map((item) => (
          <li className="flex gap-4 py-4 first:pt-0 last:pb-0" key={item.id}>
            <OrderItemImage alt={item.productName} src={item.productImage} />
            <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-950 sm:text-base">
                  {item.productName}
                </p>
                {item.variantAttributes && item.variantAttributes.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {item.variantAttributes.map((attr) => (
                      <span
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700"
                        key={`${attr.attributeId}-${attr.valueId}`}
                      >
                        {attr.colorHex && (
                          <span
                            aria-hidden="true"
                            className="size-2.5 rounded-full border border-black/15"
                            style={{ backgroundColor: attr.colorHex }}
                          />
                        )}
                        {attr.attributeName}: {attr.value}
                      </span>
                    ))}
                  </div>
                )}
                {showSku && item.sku && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    SKU: {item.sku}
                  </p>
                )}
                <p className="mt-1 text-sm text-slate-600">
                  {formatPrice(item.unitPrice)} × {item.quantity}
                </p>
              </div>
              <p className="text-sm font-bold tabular-nums text-slate-950 sm:text-base">
                {formatPrice(item.subtotal)}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
