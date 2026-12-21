import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../../components/common/EmptyState";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { Pagination } from "../../components/common/Pagination";
import { OrderFilters } from "../../components/orders/OrderFilters";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "../../components/orders/OrderStatusBadge";
import {
  ORDER_CONSTANTS,
  ORDER_MESSAGES,
} from "../../constants/orders.constants";
import { useAdminOrders } from "../../hooks/useOrders";
import type { ListAdminOrdersParams } from "../../types/orders";
import { toApiError } from "../../utils/api-error";
import { formatPrice } from "../../utils/format-price";

const initialFilters: ListAdminOrdersParams = {
  page: ORDER_CONSTANTS.DEFAULT_PAGE,
  limit: ORDER_CONSTANTS.DEFAULT_LIMIT,
  sortOrder: "desc",
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(date);
}

export function OrderManagementPage() {
  const [filters, setFilters] =
    useState<ListAdminOrdersParams>(initialFilters);
  const hasInvalidDateRange = Boolean(
    filters.startDate &&
      filters.endDate &&
      filters.startDate > filters.endDate,
  );
  const ordersQuery = useAdminOrders(hasInvalidDateRange ? {} : filters);

  function handleFilterChange(next: Partial<ListAdminOrdersParams>) {
    setFilters((current) => ({ ...current, ...next }));
  }

  function handleReset() {
    setFilters(initialFilters);
  }

  const orders = ordersQuery.data?.data ?? [];
  const pagination = ordersQuery.data?.pagination;

  const pageCounts = {
    pending: orders.filter((order) => order.status === "PENDING").length,
    processing: orders.filter((order) => order.status === "PROCESSING").length,
    shipped: orders.filter((order) => order.status === "SHIPPED").length,
    delivered: orders.filter((order) => order.status === "DELIVERED").length,
    cancelled: orders.filter((order) => order.status === "CANCELLED").length,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
          {ORDER_MESSAGES.ADMIN_PAGE_TITLE}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          {ORDER_MESSAGES.ADMIN_PAGE_DESCRIPTION}
        </p>
      </div>

      {pagination && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Total orders</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-950">
              {pagination.total}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Matching filters
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Pending</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-amber-800">
              {pageCounts.pending}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">On this page</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Processing</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-sky-800">
              {pageCounts.processing}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">On this page</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Shipped</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-indigo-800">
              {pageCounts.shipped}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">On this page</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Delivered</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-900">
              {pageCounts.delivered}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">On this page</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Cancelled</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-700">
              {pageCounts.cancelled}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">On this page</p>
          </div>
        </div>
      )}

      <OrderFilters
        filters={filters}
        onChange={handleFilterChange}
        onReset={handleReset}
        showDateRange
        showSearch
      />

      {ordersQuery.isPending ? (
        <LoadingState label="Loading orders" />
      ) : ordersQuery.isError ? (
        <ErrorMessage
          message={toApiError(ordersQuery.error).message}
          onRetry={() => void ordersQuery.refetch()}
        />
      ) : orders.length === 0 ? (
        <EmptyState
          description={ORDER_MESSAGES.EMPTY_ADMIN_DESCRIPTION}
          title={ORDER_MESSAGES.EMPTY_ADMIN_TITLE}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3.5 sm:px-5" scope="col">
                    Order
                  </th>
                  <th className="px-4 py-3.5" scope="col">
                    Date
                  </th>
                  <th className="px-4 py-3.5" scope="col">
                    Items
                  </th>
                  <th className="px-4 py-3.5" scope="col">
                    Total
                  </th>
                  <th className="px-4 py-3.5" scope="col">
                    Payment
                  </th>
                  <th className="px-4 py-3.5" scope="col">
                    Status
                  </th>
                  <th className="px-4 py-3.5 text-right sm:px-5" scope="col">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => {
                  const itemCount = order.items.reduce(
                    (sum, item) => sum + item.quantity,
                    0,
                  );
                  return (
                    <tr
                      className="transition hover:bg-slate-50/70"
                      key={order.id}
                    >
                      <td className="px-4 py-4 font-semibold text-slate-950 sm:px-5">
                        #{order.orderNumber}
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="px-4 py-4 tabular-nums text-slate-700">
                        {itemCount}
                      </td>
                      <td className="px-4 py-4 font-semibold tabular-nums text-slate-950">
                        {formatPrice(order.totalAmount)}
                      </td>
                      <td className="px-4 py-4">
                        <PaymentStatusBadge status={order.paymentStatus} />
                      </td>
                      <td className="px-4 py-4">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="px-4 py-4 text-right sm:px-5">
                        <Link
                          className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                          to={`/dashboard/orders/${order.id}`}
                        >
                          <span>Details</span>
                          <ArrowRight aria-hidden="true" className="size-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="border-t border-slate-200 px-4 py-3 sm:px-5">
              <Pagination
                onPageChange={(page) => handleFilterChange({ page })}
                page={pagination.page}
                totalPages={pagination.totalPages}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
