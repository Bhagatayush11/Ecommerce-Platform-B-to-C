import { useQueries, useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Boxes,
  FolderTree,
  IndianRupee,
} from "lucide-react";
import { Link } from "react-router-dom";
import { ADMIN_PERMISSIONS } from "../../constants/admin.constants";
import { categoryService } from "../../services/category.service";
import { productService } from "../../services/product.service";
import { useAuthStore } from "../../store/auth.store";
import type { ProductStatus } from "../../types/catalog";
import { toApiError } from "../../utils/api-error";
import { ErrorMessage } from "../../components/common/ErrorMessage";

const productStatuses: Array<{
  status: ProductStatus;
  label: string;
  icon: typeof Boxes;
}> = [
  { status: "ACTIVE", label: "Active products", icon: Boxes },
  { status: "DRAFT", label: "Draft products", icon: IndianRupee },
  { status: "ARCHIVED", label: "Archived products", icon: FolderTree },
];

export function DashboardOverviewPage() {
  const user = useAuthStore((state) => state.user);
  const permissions = new Set(
    (user?.roles ?? []).flatMap(({ role }) =>
      role.permissions.map(({ key }) => key),
    ),
  );
  const canReadProducts = permissions.has(ADMIN_PERMISSIONS.PRODUCTS_READ);
  const canReadUsers = permissions.has(ADMIN_PERMISSIONS.USERS_READ);
  const canManageCategories = permissions.has(
    ADMIN_PERMISSIONS.CATEGORIES_MANAGE,
  );
  const canReadInventory = permissions.has(ADMIN_PERMISSIONS.INVENTORY_READ);
  const productCounts = useQueries({
    queries: productStatuses.map(({ status }) => ({
      queryKey: ["admin", "dashboard", "products", status],
      queryFn: () =>
        productService.list({ page: 1, limit: 1, status }),
      enabled: canReadProducts,
    })),
  });
  const categoryCount = useQuery({
    queryKey: ["admin", "dashboard", "categories"],
    queryFn: () => categoryService.list({ page: 1, limit: 1 }),
    enabled: canManageCategories,
  });

  const productError = productCounts.find((query) => query.error)?.error;
  const requestError = productError ?? categoryCount.error;
  const isLoading =
    (canReadProducts && productCounts.some((query) => query.isPending)) ||
    (canManageCategories && categoryCount.isPending);

  async function retryRequests() {
    await Promise.all([
      ...(canReadProducts
        ? productCounts.map((query) => query.refetch())
        : []),
      ...(canManageCategories ? [categoryCount.refetch()] : []),
    ]);
  }

  return (
    <div className="grid gap-8">
      <section>
        <p className="text-xs font-bold tracking-[0.18em] text-emerald-800 uppercase">
          Dashboard
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
          Overview
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          A live snapshot of your catalog, loaded from the backend product and
          category list endpoints.
        </p>
      </section>

      {requestError && (
        <ErrorMessage
          message={toApiError(requestError).message}
          onRetry={() => void retryRequests()}
        />
      )}

      <section
        aria-label="Catalog summary"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {canReadProducts &&
          productStatuses.map(({ icon: Icon, label, status }, index) => {
            const query = productCounts[index];
            const count = query?.data?.pagination.total;
            return (
              <article
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                key={status}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-slate-600">{label}</p>
                  <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-900">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                </div>
                <p className="mt-5 text-3xl font-semibold tracking-tight text-slate-950">
                  {isLoading ? "—" : (count ?? "—")}
                </p>
              </article>
            );
          })}
        {canManageCategories && (
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-600">Categories</p>
              <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-900">
                <FolderTree aria-hidden="true" className="size-5" />
              </span>
            </div>
            <p className="mt-5 text-3xl font-semibold tracking-tight text-slate-950">
              {isLoading
                ? "—"
                : (categoryCount.data?.pagination.total ?? "—")}
            </p>
          </article>
        )}
      </section>

      {!canReadProducts && !canManageCategories && !canReadUsers && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
          Your administrator account does not have product or category
          management permissions. Ask an administrator to grant access.
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2">
        {canReadProducts && (
          <Link
            className="group flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            to="/dashboard/products"
          >
            <span>
              <span className="block font-semibold text-slate-950">
                Product management
              </span>
              <span className="mt-1 block text-sm text-slate-600">
                Review, create, update, and archive catalog products.
              </span>
            </span>
            <ArrowRight
              aria-hidden="true"
              className="size-5 shrink-0 text-emerald-900 transition-transform group-hover:translate-x-1"
            />
          </Link>
        )}
        {canManageCategories && (
          <Link
            className="group flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            to="/dashboard/categories"
          >
            <span>
              <span className="block font-semibold text-slate-950">
                Category management
              </span>
              <span className="mt-1 block text-sm text-slate-600">
                Create, update, activate, and delete categories.
              </span>
            </span>
            <ArrowRight
              aria-hidden="true"
              className="size-5 shrink-0 text-emerald-900 transition-transform group-hover:translate-x-1"
            />
          </Link>
        )}
        {canReadInventory && (
          <Link
            className="group flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            to="/dashboard/inventory"
          >
            <span>
              <span className="block font-semibold text-slate-950">
                Inventory management
              </span>
              <span className="mt-1 block text-sm text-slate-600">
                Monitor stock levels, low-stock alerts, and audit history.
              </span>
            </span>
            <ArrowRight
              aria-hidden="true"
              className="size-5 shrink-0 text-emerald-900 transition-transform group-hover:translate-x-1"
            />
          </Link>
        )}
        {canReadUsers && (
          <Link
            className="group flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            to="/dashboard/users"
          >
            <span>
              <span className="block font-semibold text-slate-950">
                User management
              </span>
              <span className="mt-1 block text-sm text-slate-600">
                Review accounts, manage roles, and control user access.
              </span>
            </span>
            <ArrowRight
              aria-hidden="true"
              className="size-5 shrink-0 text-emerald-900 transition-transform group-hover:translate-x-1"
            />
          </Link>
        )}
      </section>
      <p className="text-xs leading-5 text-slate-500">
        The backend does not expose a dedicated analytics endpoint. These
        counts use the catalog pagination totals and only load for permissions
        your account has.
      </p>
    </div>
  );
}
