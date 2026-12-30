import { InventoryTransactionType } from "../../../generated/prisma";

export type InventoryStockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

export interface InventoryProductSummaryDTO {
  id: string;
  name: string;
  sku: string;
  status: string;
}

export interface InventoryAdminSummaryDTO {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
}

export interface InventoryVariantSummaryDTO {
  id: string;
  sku: string;
  label: string;
  status: string;
}

export interface InventoryResponseDTO {
  id: string;
  productId: string;
  variantId: string | null;
  product: InventoryProductSummaryDTO;
  variant: InventoryVariantSummaryDTO | null;
  totalStock: number;
  reservedStock: number;
  availableStock: number;
  lowStockThreshold: number;
  stockStatus: InventoryStockStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface InventoryTransactionResponseDTO {
  id: string;
  productId: string;
  variantId: string | null;
  product?: Pick<InventoryProductSummaryDTO, "id" | "name" | "sku">;
  variant?: Pick<InventoryVariantSummaryDTO, "id" | "sku"> | null;
  type: InventoryTransactionType;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string | null;
  adminId: string | null;
  admin: InventoryAdminSummaryDTO | null;
  createdAt: Date;
}

export interface InventoryDetailResponseDTO extends InventoryResponseDTO {
  recentTransactions: InventoryTransactionResponseDTO[];
}

export interface LowStockInventoryItemDTO {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  availableStock: number;
  reservedStock: number;
  totalStock: number;
  lowStockThreshold: number;
  stockStatus: InventoryStockStatus;
  updatedAt: Date;
}

export interface PaginationDTO {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface InventoryListDTO {
  data: InventoryResponseDTO[];
  pagination: PaginationDTO;
}

export interface LowStockInventoryListDTO {
  data: LowStockInventoryItemDTO[];
  pagination: PaginationDTO;
}

export interface InventoryTransactionListDTO {
  data: InventoryTransactionResponseDTO[];
  pagination: PaginationDTO;
}

export function computeStockStatus(
  availableStock: number,
  lowStockThreshold: number,
): InventoryStockStatus {
  if (availableStock <= 0) {
    return "OUT_OF_STOCK";
  }
  if (availableStock <= lowStockThreshold) {
    return "LOW_STOCK";
  }
  return "IN_STOCK";
}

export interface InventoryRecordWithProduct {
  id: string;
  productId: string;
  variantId: string | null;
  totalStock: number;
  reservedStock: number;
  availableStock: number;
  lowStockThreshold: number;
  createdAt: Date;
  updatedAt: Date;
  product: InventoryProductSummaryDTO;
  variant?: {
    id: string;
    sku: string;
    status: string;
    attributes?: Array<{
      attributeValue: {
        value: string;
      };
    }>;
  } | null;
}

export interface InventoryTransactionRecord {
  id: string;
  productId: string;
  variantId: string | null;
  type: InventoryTransactionType;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string | null;
  adminId: string | null;
  createdAt: Date;
  product?: Pick<InventoryProductSummaryDTO, "id" | "name" | "sku">;
  variant?: { id: string; sku: string } | null;
  admin: InventoryAdminSummaryDTO | null;
}

export function toInventoryResponseDTO(
  record: InventoryRecordWithProduct,
): InventoryResponseDTO {
  const variant: InventoryVariantSummaryDTO | null = record.variant
    ? {
        id: record.variant.id,
        sku: record.variant.sku,
        label:
          record.variant.attributes
            ?.map((a) => a.attributeValue.value)
            .join(" / ") || record.variant.sku,
        status: record.variant.status,
      }
    : null;

  return {
    id: record.id,
    productId: record.productId,
    variantId: record.variantId ?? null,
    product: record.product,
    variant,
    totalStock: record.totalStock,
    reservedStock: record.reservedStock,
    availableStock: record.availableStock,
    lowStockThreshold: record.lowStockThreshold,
    stockStatus: computeStockStatus(
      record.availableStock,
      record.lowStockThreshold,
    ),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function toInventoryTransactionResponseDTO(
  record: InventoryTransactionRecord,
): InventoryTransactionResponseDTO {
  return {
    id: record.id,
    productId: record.productId,
    variantId: record.variantId ?? null,
    ...(record.product ? { product: record.product } : {}),
    ...(record.variant !== undefined ? { variant: record.variant } : {}),
    type: record.type,
    quantity: record.quantity,
    previousStock: record.previousStock,
    newStock: record.newStock,
    reason: record.reason,
    adminId: record.adminId,
    admin: record.admin,
    createdAt: record.createdAt,
  };
}

export function toInventoryDetailResponseDTO(
  record: InventoryRecordWithProduct,
  recentTransactions: InventoryTransactionRecord[],
): InventoryDetailResponseDTO {
  return {
    ...toInventoryResponseDTO(record),
    recentTransactions: recentTransactions.map(
      toInventoryTransactionResponseDTO,
    ),
  };
}

export function toLowStockInventoryItemDTO(
  record: InventoryRecordWithProduct,
): LowStockInventoryItemDTO {
  return {
    id: record.id,
    productId: record.productId,
    productName: record.product.name,
    sku: record.product.sku,
    availableStock: record.availableStock,
    reservedStock: record.reservedStock,
    totalStock: record.totalStock,
    lowStockThreshold: record.lowStockThreshold,
    stockStatus: computeStockStatus(
      record.availableStock,
      record.lowStockThreshold,
    ),
    updatedAt: record.updatedAt,
  };
}
