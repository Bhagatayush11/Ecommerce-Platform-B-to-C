import type { PaginatedResponse } from "./catalog";

export type InventoryStockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

export type InventoryTransactionType =
  | "STOCK_ADDED"
  | "STOCK_REMOVED"
  | "STOCK_RESERVED"
  | "STOCK_RELEASED"
  | "STOCK_SOLD"
  | "STOCK_RETURNED"
  | "STOCK_ADJUSTED";

export type InventorySortField =
  | "availableStock"
  | "totalStock"
  | "reservedStock"
  | "updatedAt";

export type InventorySortOrder = "asc" | "desc";

export interface InventoryProductSummary {
  id: string;
  name: string;
  sku: string;
  status: string;
}

export interface InventoryAdminSummary {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
}

export interface InventoryItem {
  id: string;
  productId: string;
  product: InventoryProductSummary;
  totalStock: number;
  reservedStock: number;
  availableStock: number;
  lowStockThreshold: number;
  stockStatus: InventoryStockStatus;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryTransaction {
  id: string;
  productId: string;
  product?: Pick<InventoryProductSummary, "id" | "name" | "sku">;
  type: InventoryTransactionType;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string | null;
  adminId: string | null;
  admin: InventoryAdminSummary | null;
  createdAt: string;
}

export interface InventoryDetail extends InventoryItem {
  recentTransactions: InventoryTransaction[];
}

export interface LowStockInventoryItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  availableStock: number;
  reservedStock: number;
  totalStock: number;
  lowStockThreshold: number;
  stockStatus: InventoryStockStatus;
  updatedAt: string;
}

export interface InventoryListParams {
  page?: number;
  limit?: number;
  search?: string;
  lowStock?: boolean;
  outOfStock?: boolean;
  sortBy?: InventorySortField;
  sortOrder?: InventorySortOrder;
}

export interface InventoryHistoryParams {
  page?: number;
  limit?: number;
  type?: InventoryTransactionType;
  adminId?: string;
  startDate?: string;
  endDate?: string;
}

export interface AddStockPayload {
  quantity: number;
  reason?: string;
  lowStockThreshold?: number;
}

export interface RemoveStockPayload {
  quantity: number;
  reason: string;
}

export interface AdjustStockPayload {
  adjustment: number;
  reason: string;
  lowStockThreshold?: number;
}

export interface InventoryMutationResponse {
  message: string;
  data: InventoryItem;
}

export type InventoryListResponse = PaginatedResponse<InventoryItem>;
export type LowStockInventoryResponse =
  PaginatedResponse<LowStockInventoryItem>;
export type InventoryHistoryResponse = PaginatedResponse<InventoryTransaction>;
