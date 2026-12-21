import { INVENTORY_STATUS_LABELS } from "../../constants/inventory.constants";
import type { InventoryStockStatus } from "../../types/inventory";

interface InventoryStatusBadgeProps {
  status: InventoryStockStatus;
}

const badgeStyles: Record<InventoryStockStatus, string> = {
  IN_STOCK: "bg-emerald-50 text-emerald-800 border-emerald-200/70",
  LOW_STOCK: "bg-amber-50 text-amber-800 border-amber-200/70",
  OUT_OF_STOCK: "bg-rose-50 text-rose-800 border-rose-200/70",
};

export function InventoryStatusBadge({ status }: InventoryStatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${badgeStyles[status]}`}
    >
      {INVENTORY_STATUS_LABELS[status]}
    </span>
  );
}
