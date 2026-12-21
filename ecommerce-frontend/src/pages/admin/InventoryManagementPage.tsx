import { useState, type FormEvent } from "react";
import { EmptyState } from "../../components/common/EmptyState";
import { ErrorMessage } from "../../components/common/ErrorMessage";
import { LoadingState } from "../../components/common/LoadingState";
import { Pagination } from "../../components/common/Pagination";
import { Toast } from "../../components/common/Toast";
import { InventoryFilters } from "../../components/inventory/InventoryFilters";
import { InventoryHistory } from "../../components/inventory/InventoryHistory";
import { InventoryStats } from "../../components/inventory/InventoryStats";
import { InventoryTable } from "../../components/inventory/InventoryTable";
import { StockAdjustmentModal } from "../../components/inventory/StockAdjustmentModal";
import { ADMIN_PERMISSIONS } from "../../constants/admin.constants";
import {
  INVENTORY_PAGE_SIZE,
  type InventoryStockFilterValue,
} from "../../constants/inventory.constants";
import {
  useInventoryList,
  useInventoryMutations,
  useInventorySummaryCounts,
} from "../../hooks/useInventory";
import { useAuthStore } from "../../store/auth.store";
import type {
  AddStockPayload,
  AdjustStockPayload,
  InventoryItem,
  InventoryListParams,
  InventorySortField,
  InventorySortOrder,
  RemoveStockPayload,
} from "../../types/inventory";
import { toApiError } from "../../utils/api-error";

export function InventoryManagementPage() {
  const user = useAuthStore((state) => state.user);
  const permissions = new Set(
    (user?.roles ?? []).flatMap(({ role }) =>
      role.permissions.map(({ key }) => key),
    ),
  );
  const canUpdate = permissions.has(ADMIN_PERMISSIONS.INVENTORY_UPDATE);
  const canAdjust = permissions.has(ADMIN_PERMISSIONS.INVENTORY_ADJUST);
  const canViewHistory = permissions.has(
    ADMIN_PERMISSIONS.INVENTORY_HISTORY_READ,
  );
  const canMutate = canUpdate || canAdjust;

  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] =
    useState<InventoryStockFilterValue>("all");
  const [sortBy, setSortBy] = useState<InventorySortField>("updatedAt");
  const [sortOrder, setSortOrder] = useState<InventorySortOrder>("desc");
  const [page, setPage] = useState(1);

  const [selectedForAdjustment, setSelectedForAdjustment] =
    useState<InventoryItem | null>(null);
  const [selectedForHistory, setSelectedForHistory] =
    useState<InventoryItem | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const params: InventoryListParams = {
    page,
    limit: INVENTORY_PAGE_SIZE,
    sortBy,
    sortOrder,
    ...(search ? { search } : {}),
    ...(stockFilter === "low" ? { lowStock: true } : {}),
    ...(stockFilter === "out" ? { outOfStock: true } : {}),
  };

  const inventoryQuery = useInventoryList(params);
  const summary = useInventorySummaryCounts();
  const { addStockMutation, adjustStockMutation, removeStockMutation } =
    useInventoryMutations();

  const isMutating =
    addStockMutation.isPending ||
    removeStockMutation.isPending ||
    adjustStockMutation.isPending;

  const items = inventoryQuery.data?.data ?? [];
  const pageAvailableStock = items.reduce(
    (sum, item) => sum + item.availableStock,
    0,
  );

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(searchDraft.trim());
    setPage(1);
  }

  function handleClearSearch() {
    setSearchDraft("");
    setSearch("");
    setPage(1);
  }

  async function handleAddStock(productId: string, payload: AddStockPayload) {
    setMutationError(null);
    try {
      const result = await addStockMutation.mutateAsync({ productId, payload });
      setToastMessage(result.message);
      setSelectedForAdjustment(null);
    } catch (error) {
      setMutationError(toApiError(error).message);
    }
  }

  async function handleRemoveStock(
    productId: string,
    payload: RemoveStockPayload,
  ) {
    setMutationError(null);
    try {
      const result = await removeStockMutation.mutateAsync({
        productId,
        payload,
      });
      setToastMessage(result.message);
      setSelectedForAdjustment(null);
    } catch (error) {
      setMutationError(toApiError(error).message);
    }
  }

  async function handleAdjustStock(
    productId: string,
    payload: AdjustStockPayload,
  ) {
    setMutationError(null);
    try {
      const result = await adjustStockMutation.mutateAsync({
        productId,
        payload,
      });
      setToastMessage(result.message);
      setSelectedForAdjustment(null);
    } catch (error) {
      setMutationError(toApiError(error).message);
    }
  }

  return (
    <div className="grid gap-6">
      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />

      <section>
        <p className="text-xs font-bold tracking-[0.18em] text-emerald-800 uppercase">
          Administration
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
          Inventory Management
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Monitor stock levels across products, spot low-stock items, and record
          audited stock adjustments.
        </p>
      </section>

      <InventoryStats
        isLoading={summary.isPending || inventoryQuery.isPending}
        lowStockCount={summary.lowStockCount}
        outOfStockCount={summary.outOfStockCount}
        pageAvailableStock={pageAvailableStock}
        totalRecords={summary.totalRecords}
      />

      <InventoryFilters
        hasActiveSearch={Boolean(search)}
        onClearSearch={handleClearSearch}
        onSearchDraftChange={setSearchDraft}
        onSearchSubmit={handleSearchSubmit}
        onSortByChange={(value) => {
          setSortBy(value);
          setPage(1);
        }}
        onSortOrderToggle={() => {
          setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
          setPage(1);
        }}
        onStockFilterChange={(value) => {
          setStockFilter(value);
          setPage(1);
        }}
        searchDraft={searchDraft}
        sortBy={sortBy}
        sortOrder={sortOrder}
        stockFilter={stockFilter}
      />

      {(inventoryQuery.error || summary.error) && (
        <ErrorMessage
          message={
            toApiError(inventoryQuery.error ?? summary.error).message
          }
          onRetry={() => {
            void inventoryQuery.refetch();
            void summary.refetchAll();
          }}
        />
      )}

      {inventoryQuery.isPending && (
        <LoadingState label="Loading inventory records" />
      )}

      {!inventoryQuery.isPending &&
        !inventoryQuery.error &&
        items.length === 0 && (
          <EmptyState
            description={
              search || stockFilter !== "all"
                ? "Try clearing your search query or changing the stock status filter."
                : "Inventory records appear here once stock is added for products."
            }
            title="No inventory records found"
          />
        )}

      {!inventoryQuery.isPending && !inventoryQuery.error && items.length > 0 && (
        <div className="grid gap-4">
          <InventoryTable
            canMutate={canMutate}
            canViewHistory={canViewHistory}
            items={items}
            onAdjust={(item) => {
              setMutationError(null);
              setSelectedForAdjustment(item);
            }}
            onViewHistory={(item) => setSelectedForHistory(item)}
          />
          {inventoryQuery.data && (
            <Pagination
              onPageChange={setPage}
              page={inventoryQuery.data.pagination.page}
              totalPages={inventoryQuery.data.pagination.totalPages}
            />
          )}
        </div>
      )}

      <p className="text-xs leading-5 text-slate-500">
        Record counts use backend pagination totals. Available stock in the
        summary card reflects the current page only because no dedicated
        inventory analytics endpoint is exposed.
      </p>

      <StockAdjustmentModal
        canAdjust={canAdjust}
        canUpdate={canUpdate}
        isSubmitting={isMutating}
        item={selectedForAdjustment}
        onAddStock={handleAddStock}
        onAdjustStock={handleAdjustStock}
        onClose={() => {
          setMutationError(null);
          setSelectedForAdjustment(null);
        }}
        onRemoveStock={handleRemoveStock}
        open={Boolean(selectedForAdjustment)}
        serverError={mutationError}
      />

      <InventoryHistory
        item={selectedForHistory}
        onClose={() => setSelectedForHistory(null)}
        open={Boolean(selectedForHistory)}
      />
    </div>
  );
}
