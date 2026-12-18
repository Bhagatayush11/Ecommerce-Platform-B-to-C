import { ImageOff } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { ProductListItem } from "../../types/catalog";
import { formatPrice } from "../../utils/format-price";

interface ProductCardProps {
  product: ProductListItem;
}

export function ProductCard({ product }: ProductCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = product.primaryImage?.imageUrl;
  const compareAtPrice = product.compareAtPrice;
  const hasDiscount =
    compareAtPrice !== null &&
    Number.isFinite(Number(compareAtPrice)) &&
    Number(compareAtPrice) > Number(product.price);

  return (
    <article className="group h-full overflow-hidden rounded-2xl border border-slate-200 bg-white transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-900/5">
      <Link
        aria-label={`View ${product.name}`}
        className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-700"
        to={`/products/${product.slug}`}
      >
        <div className="relative aspect-[4/5] overflow-hidden bg-slate-100">
          {imageUrl && !imageFailed ? (
            <img
              alt={product.primaryImage?.altText || product.name}
              className="size-full object-cover transition duration-300 group-hover:scale-[1.03]"
              decoding="async"
              loading="lazy"
              onError={() => setImageFailed(true)}
              src={imageUrl}
            />
          ) : (
            <div className="flex size-full items-center justify-center bg-gradient-to-br from-slate-100 to-emerald-50 text-slate-400">
              <ImageOff
                aria-hidden="true"
                className="size-9"
                strokeWidth={1.5}
              />
            </div>
          )}
          {product.isFeatured && (
            <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-emerald-950 uppercase shadow-sm">
              Featured
            </span>
          )}
        </div>
        <div className="p-3.5 sm:p-4">
          <p className="text-xs font-medium text-slate-500">
            {product.brand || product.category.name}
          </p>
          <h3 className="mt-1 line-clamp-2 min-h-10 text-sm leading-5 font-semibold text-slate-900 group-hover:text-emerald-900">
            {product.name}
          </h3>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-base font-bold text-slate-950">
              {formatPrice(product.price)}
            </span>
            {hasDiscount && compareAtPrice && (
              <span className="text-sm text-slate-400 line-through">
                {formatPrice(compareAtPrice)}
              </span>
            )}
          </div>
        </div>
      </Link>
    </article>
  );
}
