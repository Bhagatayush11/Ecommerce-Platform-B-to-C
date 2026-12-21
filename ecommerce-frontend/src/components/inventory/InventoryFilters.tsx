import { ArrowDownWideNarrow, ArrowUpNarrowWide, Search } from "lucide-react";
import type { FormEvent } from "react";
import {
  INVENTORY_SORT_OPTIONS,
  INVENTORY_STOCK_FILTER_OPTIONS,
  type InventoryStockFilterValue,
} from "../../constants/inventory.constants";
import type {
  InventorySortField,
  InventorySortOrder,
} from "../../types/inventory";
import { Button } from "../common/Button";

interface InventoryFiltersProps {
  searchDraft: string;
  onSearchDraftChange: (value: string) => void;
  onSearchSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClearSearch: () => void;
  hasActiveSearch: boolean;
  stockFilter: InventoryStockFilterValue;
  onStockFilterChange: (value: InventoryStockFilterValue) => void;
  sortBy: InventorySortField;
  onSortByChange: (value: InventorySortField) => void;
  sortOrder: InventorySortOrder;
  onSortOrderToggle: () => void;
}

export function InventoryFilters({
  hasActiveSearch,
  onClearSearch,
  onSearchDraftChange,
  onSearchSubmit,
  onSortByChange,
  onSortOrderToggle,
  onStockFilterChange,
  searchDraft,
  sortBy,
  sortOrder,
  stockFilter,
}: InventoryFiltersProps) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
      <form
        className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center"
        onSubmit={onSearchSubmit}
      >
        <div className="relative flex-1 sm:max-w-sm">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
          />
          <input
            aria-label="Search inventory by product name, SKU, or ID"
            className="min-h-10 w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
            onChange={(event) => onSearchDraftChange(event.target.value)}
            placeholder="Search by product, SKU, or ID"
            type="search"
            value={searchDraft}
          />
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" type="submit" variant="secondary">
            Search
          </Button>
          {hasActiveSearch && (
            <Button
              onClick={onClearSearch}
              size="sm"
              type="button"
              variant="ghost"
            >
              Clear
            </Button>
          )}
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="inventory-stock-filter">
          Filter by stock status
        </label>
        <select
          className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 outline-none transition hover:border-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
          id="inventory-stock-filter"
          onChange={(event) =>
            onStockFilterChange(
              event.target.value as InventoryStockFilterValue,
            )
          }
          value={stockFilter}
        >
          {INVENTORY_STOCK_FILTER_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <label className="sr-only" htmlFor="inventory-sort-by">
          Sort inventory by
        </label>
        <select
          className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 outline-none transition hover:border-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10"
          id="inventory-sort-by"
          onChange={(event) =>
            onSortByChange(event.target.value as InventorySortField)
          }
          value={sortBy}
        >
          {INVENTORY_SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              Sort: {option.label}
            </option>
          ))}
        </select>

        <Button
          aria-label={`Toggle sort direction (currently ${sortOrder === "asc" ? "ascending" : "descending"})`}
          onClick={onSortOrderToggle}
          size="sm"
          title={sortOrder === "asc" ? "Ascending" : "Descending"}
          type="button"
          variant="secondary"
        >
          {sortOrder === "asc" ? (
            <ArrowUpNarrowWide aria-hidden="true" className="size-4" />
          ) : (
            <ArrowDownWideNarrow aria-hidden="true" className="size-4" />
          )}
          <span className="hidden sm:inline">
            {sortOrder === "asc" ? "Asc" : "Desc"}
          </span>
        </Button>
      </div>
    </div>
  );
}
