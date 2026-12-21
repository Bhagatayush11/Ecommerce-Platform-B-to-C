import { RotateCcw, Search } from "lucide-react";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_VALUES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_VALUES,
} from "../../constants/orders.constants";
import type {
  ListAdminOrdersParams,
  OrderStatus,
  PaymentStatus,
} from "../../types/orders";
import { Button } from "../common/Button";

interface OrderFiltersProps {
  filters: ListAdminOrdersParams;
  onChange: (next: Partial<ListAdminOrdersParams>) => void;
  onReset: () => void;
  showSearch?: boolean;
  showDateRange?: boolean;
}

export function OrderFilters({
  filters,
  onChange,
  onReset,
  showSearch = false,
  showDateRange = false,
}: OrderFiltersProps) {
  const hasInvalidDateRange = Boolean(
    filters.startDate &&
      filters.endDate &&
      filters.startDate > filters.endDate,
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {showSearch && (
          <div className="sm:col-span-2 lg:col-span-2">
            <label
              className="mb-1.5 block text-xs font-semibold text-slate-700"
              htmlFor="order-filter-search"
            >
              Search
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                id="order-filter-search"
                onChange={(event) =>
                  onChange({ search: event.target.value, page: 1 })
                }
                placeholder="Order number, customer name, or email"
                type="search"
                value={filters.search ?? ""}
              />
            </div>
          </div>
        )}

        <div>
          <label
            className="mb-1.5 block text-xs font-semibold text-slate-700"
            htmlFor="order-filter-status"
          >
            Order status
          </label>
          <select
            className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            id="order-filter-status"
            onChange={(event) =>
              onChange({
                status: event.target.value
                  ? (event.target.value as OrderStatus)
                  : undefined,
                page: 1,
              })
            }
            value={filters.status ?? ""}
          >
            <option value="">All statuses</option>
            {ORDER_STATUS_VALUES.map((status) => (
              <option key={status} value={status}>
                {ORDER_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            className="mb-1.5 block text-xs font-semibold text-slate-700"
            htmlFor="order-filter-payment"
          >
            Payment status
          </label>
          <select
            className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            id="order-filter-payment"
            onChange={(event) =>
              onChange({
                paymentStatus: event.target.value
                  ? (event.target.value as PaymentStatus)
                  : undefined,
                page: 1,
              })
            }
            value={filters.paymentStatus ?? ""}
          >
            <option value="">All payment statuses</option>
            {PAYMENT_STATUS_VALUES.map((status) => (
              <option key={status} value={status}>
                {PAYMENT_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>

        {showDateRange && (
          <>
            <div>
              <label
                className="mb-1.5 block text-xs font-semibold text-slate-700"
                htmlFor="order-filter-start-date"
              >
                Start date
              </label>
              <input
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                id="order-filter-start-date"
                onChange={(event) =>
                  onChange({
                    startDate: event.target.value || undefined,
                    page: 1,
                  })
                }
                type="date"
                value={filters.startDate ?? ""}
              />
            </div>

            <div>
              <label
                className="mb-1.5 block text-xs font-semibold text-slate-700"
                htmlFor="order-filter-end-date"
              >
                End date
              </label>
              <input
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                id="order-filter-end-date"
                onChange={(event) =>
                  onChange({
                    endDate: event.target.value || undefined,
                    page: 1,
                  })
                }
                type="date"
                value={filters.endDate ?? ""}
              />
            </div>
          </>
        )}

        <div>
          <label
            className="mb-1.5 block text-xs font-semibold text-slate-700"
            htmlFor="order-filter-sort"
          >
            Sort by date
          </label>
          <select
            className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            id="order-filter-sort"
            onChange={(event) =>
              onChange({
                sortOrder: event.target.value as "asc" | "desc",
                page: 1,
              })
            }
            value={filters.sortOrder ?? "desc"}
          >
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
        </div>

        <div className="flex items-end">
          <Button
            className="w-full sm:w-auto"
            onClick={onReset}
            size="sm"
            variant="secondary"
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            <span>Reset</span>
          </Button>
        </div>
      </div>

      {hasInvalidDateRange && (
        <p className="mt-3 text-xs font-medium text-rose-700" role="alert">
          Start date must be on or before the end date.
        </p>
      )}
    </div>
  );
}
