import { History, SlidersHorizontal } from "lucide-react";
import type { InventoryItem } from "../../types/inventory";
import { Button } from "../common/Button";
import { InventoryStatusBadge } from "./InventoryStatusBadge";

interface InventoryTableProps {
  items: InventoryItem[];
  canMutate: boolean;
  canViewHistory: boolean;
  onAdjust: (item: InventoryItem) => void;
  onViewHistory: (item: InventoryItem) => void;
}

function formatUpdatedDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function InventoryTable({
  canMutate,
  canViewHistory,
  items,
  onAdjust,
  onViewHistory,
}: InventoryTableProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold tracking-wide text-slate-600 uppercase">
              <th className="px-4 py-3.5">Product</th>
              <th className="px-4 py-3.5">SKU</th>
              <th className="px-4 py-3.5 text-right">Total</th>
              <th className="px-4 py-3.5 text-right">Reserved</th>
              <th className="px-4 py-3.5 text-right">Available</th>
              <th className="px-4 py-3.5 text-right">Threshold</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Last updated</th>
              {(canMutate || canViewHistory) && (
                <th className="px-4 py-3.5 text-right">Actions</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => (
              <tr
                className="transition hover:bg-slate-50/70"
                key={item.id}
              >
                <td className="px-4 py-3.5">
                  <p className="font-semibold text-slate-950">
                    {item.product.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {item.productId}
                  </p>
                </td>
                <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                  {item.product.sku}
                </td>
                <td className="px-4 py-3.5 text-right font-medium text-slate-900">
                  {item.totalStock}
                </td>
                <td className="px-4 py-3.5 text-right text-slate-600">
                  {item.reservedStock}
                </td>
                <td className="px-4 py-3.5 text-right font-semibold text-slate-950">
                  {item.availableStock}
                </td>
                <td className="px-4 py-3.5 text-right text-slate-600">
                  {item.lowStockThreshold}
                </td>
                <td className="px-4 py-3.5">
                  <InventoryStatusBadge status={item.stockStatus} />
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">
                  {formatUpdatedDate(item.updatedAt)}
                </td>
                {(canMutate || canViewHistory) && (
                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-2">
                      {canMutate && (
                        <Button
                          onClick={() => onAdjust(item)}
                          size="sm"
                          type="button"
                          variant="secondary"
                        >
                          <SlidersHorizontal
                            aria-hidden="true"
                            className="size-3.5"
                          />
                          Manage
                        </Button>
                      )}
                      {canViewHistory && (
                        <Button
                          aria-label={`View history for ${item.product.name}`}
                          onClick={() => onViewHistory(item)}
                          size="sm"
                          type="button"
                          variant="ghost"
                        >
                          <History aria-hidden="true" className="size-4" />
                          <span className="hidden xl:inline">History</span>
                        </Button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
