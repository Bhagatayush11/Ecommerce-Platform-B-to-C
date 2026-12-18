import type { ProductListItem } from "../../types/catalog";
import { ProductCard } from "./ProductCard";

interface ProductGridProps {
  products: ProductListItem[];
  columns?: 2 | 3 | 4;
}

const columnClasses = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-2 lg:grid-cols-4",
} as const;

export function ProductGrid({ columns = 4, products }: ProductGridProps) {
  return (
    <div
      className={`grid grid-cols-2 gap-3 sm:gap-5 ${columnClasses[columns]}`}
    >
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}

interface ProductGridSkeletonProps {
  count?: number;
}

export function ProductGridSkeleton({
  count = 4,
}: ProductGridSkeletonProps) {
  return (
    <div
      aria-label="Loading products"
      className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4"
      role="status"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          aria-hidden="true"
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
          key={index}
        >
          <div className="aspect-[4/5] animate-pulse bg-slate-200" />
          <div className="space-y-2 p-4">
            <div className="h-3 w-1/3 animate-pulse rounded bg-slate-200" />
            <div className="h-4 w-4/5 animate-pulse rounded bg-slate-200" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-slate-200" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading products</span>
    </div>
  );
}
