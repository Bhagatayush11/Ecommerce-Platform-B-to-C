export type BulkImportFileType = "XLSX" | "XLS" | "XML" | "PDF";

export type BulkImportJobStatus =
  | "UPLOADED"
  | "PARSED"
  | "VALIDATED"
  | "QUEUED"
  | "PROCESSING"
  | "COMPLETED"
  | "PARTIALLY_COMPLETED"
  | "FAILED";

export type BulkImportRowStatus =
  | "PENDING"
  | "VALID"
  | "INVALID"
  | "DUPLICATE"
  | "IMPORTED"
  | "UPDATED"
  | "SKIPPED"
  | "FAILED";

export type BulkImportDuplicatePolicy = "SKIP" | "UPDATE" | "REJECT";
export type BulkImportConfidence = "HIGH" | "MEDIUM" | "LOW";

export type SupportedImportField =
  | "name"
  | "slug"
  | "sku"
  | "description"
  | "shortDescription"
  | "brand"
  | "price"
  | "compareAtPrice"
  | "category"
  | "categoryId"
  | "status"
  | "isFeatured"
  | "stockQuantity"
  | "lowStockThreshold"
  | "imageUrls";

export type ColumnMapping = Partial<Record<SupportedImportField, string>>;

export interface RowValidationError {
  field: string;
  code: string;
  message: string;
}

export interface BulkImportJob {
  id: string;
  adminId: string;
  fileName: string;
  fileType: BulkImportFileType;
  fileSizeBytes: number;
  selectedSheet: string | null;
  availableSheets: string[] | null;
  availableColumns: string[];
  columnMapping: ColumnMapping | null;
  status: BulkImportJobStatus;
  duplicatePolicy: BulkImportDuplicatePolicy;
  updateInventoryOnDuplicate: boolean;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  successfulRows: number;
  failedRows: number;
  skippedRows: number;
  extractionConfidence: BulkImportConfidence | null;
  requiresManualReview: boolean;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BulkImportRow {
  id: string;
  jobId: string;
  rowNumber: number;
  rawData: Record<string, unknown>;
  mappedData: Record<string, unknown> | null;
  sku: string | null;
  status: BulkImportRowStatus;
  needsReview: boolean;
  reviewApproved: boolean;
  validationErrors: RowValidationError[];
  warnings: string[];
  productId: string | null;
  errorMessage: string | null;
  updatedAt: string;
}

export interface BulkImportPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface BulkImportPreviewResponse {
  message: string;
  job: BulkImportJob;
  data: BulkImportRow[];
  pagination: BulkImportPagination;
}

export interface BulkImportHistoryResponse {
  message: string;
  data: BulkImportJob[];
  pagination: BulkImportPagination;
}

export interface ValidateImportPayload {
  columnMapping?: ColumnMapping | undefined;
  selectedSheet?: string | undefined;
  duplicatePolicy: BulkImportDuplicatePolicy;
  updateInventoryOnDuplicate: boolean;
  approveAllManualReview?: boolean | undefined;
  corrections?:
    | {
        rowNumber: number;
        data: Record<string, unknown>;
        reviewApproved?: boolean | undefined;
      }[]
    | undefined;
}

export interface ConfirmImportPayload {
  duplicatePolicy?: BulkImportDuplicatePolicy | undefined;
  updateInventoryOnDuplicate?: boolean | undefined;
  idempotencyKey?: string | undefined;
  skipUnreviewedRows?: boolean | undefined;
}
