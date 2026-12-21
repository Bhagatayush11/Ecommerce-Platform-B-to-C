import { zodResolver } from "@hookform/resolvers/zod";
import { RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../../components/common/Button";
import { EmptyState } from "../../components/common/EmptyState";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { Pagination } from "../../components/common/Pagination";
import { TextInput } from "../../components/common/TextInput";
import {
  ProductGrid,
  ProductGridSkeleton,
} from "../../components/products/ProductGrid";
import { useCategories } from "../../hooks/useCategories";
import { useProducts } from "../../hooks/useProducts";
import {
  productFiltersSchema,
  type ProductFiltersValues,
} from "../../schemas/product-filters.schema";
import type { ProductListParams } from "../../types/catalog";
import { toApiError } from "../../utils/api-error";

const PAGE_SIZE = 12;
const DEFAULT_FILTERS: ProductFiltersValues = {
  search: "",
  categoryId: "",
  brand: "",
  minPrice: "",
  maxPrice: "",
  isFeatured: false,
  sortBy: "createdAt",
  sortOrder: "desc",
};
const SORT_FIELDS: ProductFiltersValues["sortBy"][] = [
  "price",
  "name",
  "createdAt",
  "updatedAt",
];
const SORT_ORDERS: ProductFiltersValues["sortOrder"][] = ["asc", "desc"];

function getSortBy(value: string | null): ProductFiltersValues["sortBy"] {
  return SORT_FIELDS.find((sortBy) => sortBy === value) ?? DEFAULT_FILTERS.sortBy;
}

function getSortOrder(
  value: string | null,
): ProductFiltersValues["sortOrder"] {
  return (
    SORT_ORDERS.find((sortOrder) => sortOrder === value) ??
    DEFAULT_FILTERS.sortOrder
  );
}

function parsePositiveInteger(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function formValuesFromParams(
  params: URLSearchParams,
): ProductFiltersValues {
  const sortBy = params.get("sortBy");
  const sortOrder = params.get("sortOrder");
  const categoryId = parsePositiveInteger(params.get("categoryId"));

  return {
    search: params.get("search") ?? "",
    categoryId: categoryId ? String(categoryId) : "",
    brand: params.get("brand") ?? "",
    minPrice: params.get("minPrice") ?? "",
    maxPrice: params.get("maxPrice") ?? "",
    isFeatured: params.get("isFeatured") === "true",
    sortBy: getSortBy(sortBy),
    sortOrder: getSortOrder(sortOrder),
  };
}

function queryFromParams(params: URLSearchParams): ProductListParams {
  const page = parsePositiveInteger(params.get("page")) ?? 1;
  const categoryId = parsePositiveInteger(params.get("categoryId"));
  const search = params.get("search")?.trim();
  const brand = params.get("brand")?.trim();
  const minPrice = params.get("minPrice") ?? "";
  const maxPrice = params.get("maxPrice") ?? "";
  const isFeatured = params.get("isFeatured");

  return {
    page,
    limit: PAGE_SIZE,
    sortBy: getSortBy(params.get("sortBy")),
    sortOrder: getSortOrder(params.get("sortOrder")),
    ...(search ? { search } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(brand ? { brand } : {}),
    ...(minPrice ? { minPrice } : {}),
    ...(maxPrice ? { maxPrice } : {}),
    ...(isFeatured === "true" ? { isFeatured: true } : {}),
  };
}

export function ProductListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const queryParams = queryFromParams(searchParams);
  const products = useProducts(queryParams);
  const categories = useCategories({
    page: 1,
    limit: 100,
    isActive: true,
    sortBy: "name",
    sortOrder: "asc",
  });
  const categoryId = queryParams.categoryId;
  const selectedCategory = categories.data?.data.find(
    (category) => category.id === categoryId,
  );
  const page = queryParams.page ?? 1;
  const totalPages = products.data?.pagination.totalPages;
  const filterSearchParams = new URLSearchParams(searchParams);
  filterSearchParams.delete("page");
  const filterParamsKey = filterSearchParams.toString();

  const {
    formState: { errors },
    handleSubmit,
    register,
    reset,
    setValue,
  } = useForm<ProductFiltersValues>({
    resolver: zodResolver(productFiltersSchema),
    defaultValues: formValuesFromParams(searchParams),
  });

  useEffect(() => {
    reset(formValuesFromParams(new URLSearchParams(filterParamsKey)));
  }, [filterParamsKey, reset]);

  useEffect(() => {
    if (!categories.isSuccess) return;
    setValue("categoryId", categoryId ? String(categoryId) : "");
  }, [categories.isSuccess, categoryId, setValue]);

  useEffect(() => {
    if (totalPages === undefined || page <= Math.max(totalPages, 1)) return;
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("page", String(Math.max(totalPages, 1)));
        return next;
      },
      { replace: true },
    );
  }, [page, setSearchParams, totalPages]);

  function applyFilters(values: ProductFiltersValues) {
    const next = new URLSearchParams();
    next.set("page", "1");
    next.set("sortBy", values.sortBy);
    next.set("sortOrder", values.sortOrder);

    const search = values.search.trim();
    const brand = values.brand.trim();
    if (search) next.set("search", search);
    if (values.categoryId) next.set("categoryId", values.categoryId);
    if (brand) next.set("brand", brand);
    if (values.minPrice) next.set("minPrice", values.minPrice);
    if (values.maxPrice) next.set("maxPrice", values.maxPrice);
    if (values.isFeatured) next.set("isFeatured", "true");

    setSearchParams(next);
    setFiltersOpen(false);
  }

  function resetFilters() {
    reset(DEFAULT_FILTERS);
    setSearchParams({
      page: "1",
      sortBy: DEFAULT_FILTERS.sortBy,
      sortOrder: DEFAULT_FILTERS.sortOrder,
    });
  }

  function changePage(nextPage: number) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set("page", String(nextPage));
      return next;
    });
  }

  const activeFilterCount = [
    queryParams.search,
    queryParams.categoryId,
    queryParams.brand,
    queryParams.minPrice,
    queryParams.maxPrice,
    queryParams.isFeatured ? "featured" : undefined,
    queryParams.sortBy !== DEFAULT_FILTERS.sortBy ? "sortBy" : undefined,
    queryParams.sortOrder !== DEFAULT_FILTERS.sortOrder
      ? "sortOrder"
      : undefined,
  ].filter(Boolean).length;

  const title = selectedCategory
    ? selectedCategory.name
    : queryParams.search
      ? "Search results"
      : "Shop all products";

  return (
    <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-5 text-sm text-slate-500">
        <Link className="transition hover:text-emerald-900" to="/">
          Home
        </Link>
        <span aria-hidden="true" className="px-2">
          /
        </span>
        <span aria-current="page" className="font-medium text-slate-800">
          {title}
        </span>
      </nav>

      <div className="mb-7 max-w-3xl">
        <p className="text-xs font-bold tracking-[0.16em] text-emerald-800 uppercase">
          Product collection
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
          {title}
        </h1>
        {selectedCategory?.description && (
          <p className="mt-3 text-base leading-7 text-slate-600">
            {selectedCategory.description}
          </p>
        )}
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            aria-controls="product-filters-panel"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((isOpen) => !isOpen)}
            size="sm"
            variant={filtersOpen ? "primary" : "secondary"}
          >
            <SlidersHorizontal aria-hidden="true" className="size-4" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span
                className={`ml-0.5 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] leading-none font-bold tabular-nums ${
                  filtersOpen
                    ? "bg-emerald-200 text-emerald-950"
                    : "bg-emerald-900 text-white"
                }`}
              >
                {activeFilterCount}
              </span>
            )}
          </Button>
          {activeFilterCount > 0 && !filtersOpen && (
            <button
              className="inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              onClick={resetFilters}
              type="button"
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              <span>Clear filters</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          {queryParams.search && (
            <p className="max-w-[16rem] truncate text-sm text-slate-500">
              Results for{" "}
              <span className="font-medium text-slate-700">
                {queryParams.search}
              </span>
            </p>
          )}
          <p aria-live="polite" className="text-sm text-slate-600">
            {products.data
              ? `${products.data.pagination.total} ${products.data.pagination.total === 1 ? "product" : "products"}`
              : " "}
          </p>
        </div>
      </div>

      {filtersOpen && (
        <div
          className="mb-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
          id="product-filters-panel"
        >
          <div className="mb-4 flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Filter products
            </h2>
            <button
              aria-label="Close filters"
              className="flex size-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              onClick={() => setFiltersOpen(false)}
              type="button"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
          {categories.isError && (
            <div className="mb-5">
              <ErrorMessage
                message={`Category options could not be loaded: ${toApiError(categories.error).message}`}
                onRetry={() => void categories.refetch()}
              />
            </div>
          )}
          <form
            className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4"
            noValidate
            onSubmit={handleSubmit(applyFilters)}
          >
            <TextInput
              autoComplete="off"
              error={errors.search?.message}
              label="Search products"
              placeholder="Name or SKU"
              {...register("search")}
            />
            <div className="grid gap-1.5">
              <label
                className="text-sm font-medium text-slate-800"
                htmlFor="product-category-filter"
              >
                Category
              </label>
              <select
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10 disabled:cursor-not-allowed disabled:bg-slate-100"
                disabled={categories.isPending || categories.isError}
                id="product-category-filter"
                {...register("categoryId")}
              >
                <option value="">All categories</option>
                {categories.data?.data.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
            <TextInput
              autoComplete="off"
              error={errors.brand?.message}
              hint="Exact brand match"
              label="Brand"
              placeholder="Enter brand"
              {...register("brand")}
            />
            <fieldset className="grid gap-1.5">
              <legend className="text-sm font-medium text-slate-800">
                Price range (INR)
              </legend>
              <div className="grid grid-cols-2 gap-2">
                <TextInput
                  aria-label="Minimum price"
                  error={errors.minPrice?.message}
                  inputMode="decimal"
                  label="Minimum"
                  placeholder="Min"
                  {...register("minPrice")}
                />
                <TextInput
                  aria-label="Maximum price"
                  error={errors.maxPrice?.message}
                  inputMode="decimal"
                  label="Maximum"
                  placeholder="Max"
                  {...register("maxPrice")}
                />
              </div>
            </fieldset>
            <div className="grid gap-1.5">
              <label
                className="text-sm font-medium text-slate-800"
                htmlFor="product-sort-by"
              >
                Sort by
              </label>
              <select
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
                id="product-sort-by"
                {...register("sortBy")}
              >
                <option value="createdAt">Date added</option>
                <option value="name">Name</option>
                <option value="price">Price</option>
                <option value="updatedAt">Recently updated</option>
              </select>
            </div>
            <div className="grid gap-1.5">
              <label
                className="text-sm font-medium text-slate-800"
                htmlFor="product-sort-order"
              >
                Direction
              </label>
              <select
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
                id="product-sort-order"
                {...register("sortOrder")}
              >
                <option value="desc">Descending</option>
                <option value="asc">Ascending</option>
              </select>
            </div>
            <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-slate-800">
              <input
                className="size-4 rounded border-slate-300 accent-emerald-900 focus:ring-emerald-800"
                type="checkbox"
                {...register("isFeatured")}
              />
              Featured products only
            </label>
            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
              <Button type="submit">Apply filters</Button>
              <Button
                className="gap-2"
                onClick={resetFilters}
                type="button"
                variant="secondary"
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                Reset
              </Button>
            </div>
          </form>
        </div>
      )}

      {products.isPending ? (
        <ProductGridSkeleton count={PAGE_SIZE} />
      ) : products.isError ? (
        <ErrorMessage
          message={toApiError(products.error).message}
          onRetry={() => void products.refetch()}
        />
      ) : products.data.data.length > 0 ? (
        <>
          <ProductGrid products={products.data.data} />
          <div className="mt-8">
            <Pagination
              onPageChange={changePage}
              page={products.data.pagination.page}
              totalPages={products.data.pagination.totalPages}
            />
          </div>
        </>
      ) : (
        <EmptyState
          description="Try changing your search or filters to find available products."
          title="No products found"
        />
      )}
    </section>
  );
}
