import type {
  InventorySortField,
  InventoryStockStatus,
  InventoryTransactionType,
} from "../types/inventory";

export const INVENTORY_PAGE_SIZE = 12;
export const INVENTORY_HISTORY_PAGE_SIZE = 10;
export const INVENTORY_REASON_MAX_LENGTH = 500;

export const INVENTORY_STATUS_LABELS: Record<InventoryStockStatus, string> = {
  IN_STOCK: "In stock",
  LOW_STOCK: "Low stock",
  OUT_OF_STOCK: "Out of stock",
};

export const INVENTORY_TRANSACTION_LABELS: Record<
  InventoryTransactionType,
  string
> = {
  STOCK_ADDED: "Stock added",
  STOCK_REMOVED: "Stock removed",
  STOCK_RESERVED: "Reserved",
  STOCK_RELEASED: "Released",
  STOCK_SOLD: "Sold",
  STOCK_RETURNED: "Returned",
  STOCK_ADJUSTED: "Adjusted",
};

export const INVENTORY_STOCK_FILTER_OPTIONS = [
  { value: "all", label: "All stock levels" },
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
] as const;

export type InventoryStockFilterValue =
  (typeof INVENTORY_STOCK_FILTER_OPTIONS)[number]["value"];

export const INVENTORY_SORT_OPTIONS: ReadonlyArray<{
  value: InventorySortField;
  label: string;
}> = [
  { value: "updatedAt", label: "Last updated" },
  { value: "availableStock", label: "Available stock" },
  { value: "totalStock", label: "Total stock" },
  { value: "reservedStock", label: "Reserved stock" },
];
