import type { Category } from "../../types/catalog";
import { CategoryCard } from "./CategoryCard";

interface CategoryGridProps {
  categories: Category[];
}

export function CategoryGrid({ categories }: CategoryGridProps) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {categories.map((category) => (
        <CategoryCard category={category} key={category.id} />
      ))}
    </div>
  );
}

interface CategoryGridSkeletonProps {
  count?: number;
}

export function CategoryGridSkeleton({
  count = 8,
}: CategoryGridSkeletonProps) {
  return (
    <div
      aria-label="Loading categories"
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
      role="status"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          aria-hidden="true"
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
          key={index}
        >
          <div className="aspect-[4/3] animate-pulse bg-slate-200" />
          <div className="h-16 animate-pulse bg-white p-4">
            <div className="h-4 w-3/5 rounded bg-slate-200" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading categories</span>
    </div>
  );
}
