import { ImageOff } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { useCategoryBySlug } from "../../hooks/useCategories";
import { toApiError } from "../../utils/api-error";

export function CategoryDetailPage() {
  const { slug = "" } = useParams();
  const category = useCategoryBySlug(slug);
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      {category.isPending ? (
        <LoadingState label="Loading category" />
      ) : category.isError ? (
        <ErrorMessage
          message={toApiError(category.error).message}
          onRetry={() => void category.refetch()}
        />
      ) : category.data ? (
        <div className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white lg:grid-cols-2">
          <div className="flex min-h-64 items-center justify-center bg-gradient-to-br from-emerald-50 to-amber-50 sm:min-h-80 lg:min-h-[28rem]">
            {category.data.imageUrl && !imageFailed ? (
              <img
                alt={category.data.name}
                className="size-full max-h-[34rem] object-cover"
                onError={() => setImageFailed(true)}
                src={category.data.imageUrl}
              />
            ) : (
              <ImageOff
                aria-hidden="true"
                className="size-16 text-emerald-900/40"
                strokeWidth={1.2}
              />
            )}
          </div>
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-14">
            <p className="text-xs font-bold tracking-[0.16em] text-emerald-800 uppercase">
              Store category
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
              {category.data.name}
            </h1>
            {category.data.description && (
              <p className="mt-4 whitespace-pre-line text-base leading-7 text-slate-600">
                {category.data.description}
              </p>
            )}
            <Link
              className="mt-8 inline-flex min-h-11 w-fit items-center justify-center rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              to={`/products?categoryId=${category.data.id}`}
            >
              Browse this category
            </Link>
          </div>
        </div>
      ) : null}
    </section>
  );
}
