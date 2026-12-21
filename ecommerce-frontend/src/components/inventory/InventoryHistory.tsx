import { useState } from "react";
import {
  INVENTORY_HISTORY_PAGE_SIZE,
  INVENTORY_TRANSACTION_LABELS,
} from "../../constants/inventory.constants";
import { useInventoryHistory } from "../../hooks/useInventory";
import type { InventoryItem } from "../../types/inventory";
import { toApiError } from "../../utils/api-error";
import { EmptyState } from "../common/EmptyState";
import { ErrorMessage } from "../common/ErrorMessage";
import { LoadingState } from "../common/LoadingState";
import { Modal } from "../common/Modal";
import { Pagination } from "../common/Pagination";

interface InventoryHistoryProps {
  open: boolean;
  item: InventoryItem | null;
  onClose: () => void;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function InventoryHistory({
  item,
  onClose,
  open,
}: InventoryHistoryProps) {
  const [page, setPage] = useState(1);
  const historyQuery = useInventoryHistory(
    item?.productId ?? null,
    { page, limit: INVENTORY_HISTORY_PAGE_SIZE },
    open,
  );

  if (!item) return null;

  return (
    <Modal
      onClose={() => {
        setPage(1);
        onClose();
      }}
      open={open}
      title={`Stock history — ${item.product.name}`}
    >
      {historyQuery.isPending && (
        <LoadingState label="Loading stock history" />
      )}

      {historyQuery.error && (
        <ErrorMessage
          message={toApiError(historyQuery.error).message}
          onRetry={() => void historyQuery.refetch()}
        />
      )}

      {!historyQuery.isPending &&
        !historyQuery.error &&
        historyQuery.data &&
        historyQuery.data.data.length === 0 && (
          <EmptyState
            description="Stock additions, removals, reservations, and adjustments for this product will appear here."
            title="No stock transactions yet"
          />
        )}

      {!historyQuery.isPending &&
        !historyQuery.error &&
        historyQuery.data &&
        historyQuery.data.data.length > 0 && (
          <div className="grid gap-4">
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {historyQuery.data.data.map((entry) => {
                const isPositive = entry.quantity > 0;
                return (
                  <li className="grid gap-1.5 p-3.5 text-sm" key={entry.id}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {INVENTORY_TRANSACTION_LABELS[entry.type]}
                      </span>
                      <span
                        className={`font-semibold ${
                          isPositive ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {isPositive ? `+${entry.quantity}` : entry.quantity}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      Available stock: {entry.previousStock} →{" "}
                      <span className="font-semibold text-slate-900">
                        {entry.newStock}
                      </span>
                    </p>
                    {entry.reason && (
                      <p className="text-xs text-slate-700">{entry.reason}</p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>
                        {entry.admin
                          ? `${entry.admin.firstName}${entry.admin.lastName ? ` ${entry.admin.lastName}` : ""}`
                          : "System"}
                      </span>
                      <span>{formatDate(entry.createdAt)}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pagination
              onPageChange={setPage}
              page={historyQuery.data.pagination.page}
              totalPages={historyQuery.data.pagination.totalPages}
            />
          </div>
        )}
    </Modal>
  );
}
