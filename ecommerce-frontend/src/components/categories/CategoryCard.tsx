import { Shapes } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { Category } from "../../types/catalog";

interface CategoryCardProps {
  category: Category;
}

export function CategoryCard({ category }: CategoryCardProps) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <Link
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition duration-200 hover:-translate-y-0.5 hover:border-emerald-900/20 hover:shadow-lg hover:shadow-slate-900/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
      to={`/categories/${category.slug}`}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-emerald-50">
        {category.imageUrl && !imageFailed ? (
          <img
            alt=""
            className="size-full object-cover transition duration-300 group-hover:scale-[1.03]"
            loading="lazy"
            onError={() => setImageFailed(true)}
            src={category.imageUrl}
          />
        ) : (
          <div className="flex size-full items-center justify-center bg-gradient-to-br from-emerald-50 to-amber-50 text-emerald-900/70">
            <Shapes aria-hidden="true" className="size-10" strokeWidth={1.4} />
          </div>
        )}
      </div>
      <div className="flex flex-1 items-center justify-between gap-3 p-4">
        <div>
          <h3 className="font-semibold text-slate-900 transition group-hover:text-emerald-900">
            {category.name}
          </h3>
          {category.description && (
            <p className="mt-1 line-clamp-2 text-sm leading-5 text-slate-500">
              {category.description}
            </p>
          )}
        </div>
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-50 text-slate-600 transition group-hover:bg-emerald-900 group-hover:text-white"
        >
          →
        </span>
      </div>
    </Link>
  );
}
