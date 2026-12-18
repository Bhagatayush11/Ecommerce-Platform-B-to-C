import { useState } from "react";
import { CategoryGrid, CategoryGridSkeleton } from "../../components/categories/CategoryGrid";
import { EmptyState } from "../../components/common/EmptyState";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { Pagination } from "../../components/common/Pagination";
import { useCategories } from "../../hooks/useCategories";
import { toApiError } from "../../utils/api-error";

const PAGE_SIZE = 12;

export function CategoriesPage() {
  const [page, setPage] = useState(1);
  const categories = useCategories({
    page,
    limit: PAGE_SIZE,
    isActive: true,
    sortBy: "name",
    sortOrder: "asc",
  });

  return (
    <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="mb-8 max-w-2xl sm:mb-10">
        <p className="text-xs font-bold tracking-[0.16em] text-emerald-800 uppercase">
          Browse the store
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
          Explore categories
        </h1>
        <p className="mt-3 text-base leading-7 text-slate-600">
          Find your way to something you’ll love.
        </p>
      </div>

      {categories.isPending ? (
        <CategoryGridSkeleton count={PAGE_SIZE} />
      ) : categories.isError ? (
        <ErrorMessage
          message={toApiError(categories.error).message}
          onRetry={() => void categories.refetch()}
        />
      ) : categories.data.data.length > 0 ? (
        <>
          <CategoryGrid categories={categories.data.data} />
          <div className="mt-8">
            <Pagination
              onPageChange={setPage}
              page={categories.data.pagination.page}
              totalPages={categories.data.pagination.totalPages}
            />
          </div>
        </>
      ) : (
        <EmptyState
          description="There are no categories to browse right now."
          title="No categories found"
        />
      )}
    </section>
  );
}
