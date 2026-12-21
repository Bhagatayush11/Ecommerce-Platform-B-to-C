import { useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../../components/common/EmptyState";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { Pagination } from "../../components/common/Pagination";
import { OrderFilters } from "../../components/orders/OrderFilters";
import { OrderList } from "../../components/orders/OrderList";
import {
  ORDER_CONSTANTS,
  ORDER_MESSAGES,
} from "../../constants/orders.constants";
import { useMyOrders } from "../../hooks/useOrders";
import type { ListMyOrdersParams } from "../../types/orders";
import { toApiError } from "../../utils/api-error";

const initialFilters: ListMyOrdersParams = {
  page: ORDER_CONSTANTS.DEFAULT_PAGE,
  limit: ORDER_CONSTANTS.DEFAULT_LIMIT,
  sortOrder: "desc",
};

export function MyOrdersPage() {
  const [filters, setFilters] = useState<ListMyOrdersParams>(initialFilters);
  const ordersQuery = useMyOrders(filters);

  function handleFilterChange(next: Partial<ListMyOrdersParams>) {
    setFilters((current) => ({ ...current, ...next }));
  }

  function handleReset() {
    setFilters(initialFilters);
  }

  const orders = ordersQuery.data?.data ?? [];
  const pagination = ordersQuery.data?.pagination;

  return (
    <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
          {ORDER_MESSAGES.CUSTOMER_PAGE_TITLE}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          {ORDER_MESSAGES.CUSTOMER_PAGE_DESCRIPTION}
        </p>
      </div>

      <div className="mb-6">
        <OrderFilters
          filters={filters}
          onChange={handleFilterChange}
          onReset={handleReset}
        />
      </div>

      {ordersQuery.isPending ? (
        <LoadingState label="Loading your orders" />
      ) : ordersQuery.isError ? (
        <ErrorMessage
          message={toApiError(ordersQuery.error).message}
          onRetry={() => void ordersQuery.refetch()}
        />
      ) : orders.length === 0 ? (
        <div className="space-y-5">
          <EmptyState
            description={ORDER_MESSAGES.EMPTY_CUSTOMER_DESCRIPTION}
            title={ORDER_MESSAGES.EMPTY_CUSTOMER_TITLE}
          />
          <div className="text-center">
            <Link
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-emerald-900 px-6 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              to="/products"
            >
              Start Shopping
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <OrderList orders={orders} />
          {pagination && pagination.totalPages > 1 && (
            <div className="rounded-2xl border border-slate-200 bg-white px-5 py-3">
              <Pagination
                onPageChange={(page) => handleFilterChange({ page })}
                page={pagination.page}
                totalPages={pagination.totalPages}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
