import type {
  BulkImportConfidence,
  BulkImportDuplicatePolicy,
  BulkImportFileType,
  BulkImportJobStatus,
  BulkImportRowStatus,
} from "../../../generated/prisma";

export const SUPPORTED_IMPORT_FIELDS = [
  "name",
  "slug",
  "sku",
  "description",
  "shortDescription",
  "brand",
  "price",
  "compareAtPrice",
  "category",
  "categoryId",
  "status",
  "isFeatured",
  "stockQuantity",
  "lowStockThreshold",
  "imageUrls",
] as const;

export type SupportedImportField = (typeof SUPPORTED_IMPORT_FIELDS)[number];

export type ColumnMapping = Partial<Record<SupportedImportField, string>>;

export interface RowValidationError {
  field: string;
  code: string;
  message: string;
}

export interface ParsedProductRow {
  rowNumber: number;
  rawData: Record<string, unknown>;
  needsReview?: boolean;
  warnings?: string[];
}

export interface ParseResult {
  fileType: BulkImportFileType;
  rows: ParsedProductRow[];
  availableColumns: string[];
  availableSheets?: string[];
  selectedSheet?: string;
  extractionConfidence?: BulkImportConfidence;
  requiresManualReview?: boolean;
  suggestedMapping: ColumnMapping;
}

export interface MappedProductData {
  name?: string;
  slug?: string;
  sku?: string;
  description?: string | null;
  shortDescription?: string | null;
  brand?: string | null;
  price?: string;
  compareAtPrice?: string | null;
  category?: string;
  categoryId?: number;
  status?: "DRAFT" | "ACTIVE" | "ARCHIVED";
  isFeatured?: boolean;
  stockQuantity?: number;
  lowStockThreshold?: number;
  imageUrls?: string[];
}

export interface OcrExtractionResult {
  text: string;
  confidence: BulkImportConfidence;
}

export interface OcrProvider {
  isConfigured(): boolean;
  extractText(buffer: Buffer): Promise<OcrExtractionResult>;
}

export const BULK_IMPORT_AUDIT_ACTIONS = {
  UPLOADED: "IMPORT_UPLOADED",
  VALIDATED: "IMPORT_VALIDATED",
  CONFIRMED: "IMPORT_CONFIRMED",
  COMPLETED: "IMPORT_COMPLETED",
  PARTIALLY_COMPLETED: "IMPORT_PARTIALLY_COMPLETED",
  FAILED: "IMPORT_FAILED",
  PRODUCT_UPDATED: "PRODUCT_UPDATED_VIA_IMPORT",
} as const;

export type BulkImportAuditAction =
  (typeof BULK_IMPORT_AUDIT_ACTIONS)[keyof typeof BULK_IMPORT_AUDIT_ACTIONS];

export type {
  BulkImportConfidence,
  BulkImportDuplicatePolicy,
  BulkImportFileType,
  BulkImportJobStatus,
  BulkImportRowStatus,
};
