import type { BulkImportJob, BulkImportRow } from "../../../generated/prisma";

export interface BulkImportJobDTO {
  id: string;
  adminId: string;
  fileName: string;
  fileType: BulkImportJob["fileType"];
  fileSizeBytes: number;
  selectedSheet: string | null;
  availableSheets: string[] | null;
  availableColumns: string[];
  columnMapping: Record<string, string> | null;
  status: BulkImportJob["status"];
  duplicatePolicy: BulkImportJob["duplicatePolicy"];
  updateInventoryOnDuplicate: boolean;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  successfulRows: number;
  failedRows: number;
  skippedRows: number;
  extractionConfidence: BulkImportJob["extractionConfidence"];
  requiresManualReview: boolean;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BulkImportRowDTO {
  id: string;
  jobId: string;
  rowNumber: number;
  rawData: Record<string, unknown>;
  mappedData: Record<string, unknown> | null;
  sku: string | null;
  status: BulkImportRow["status"];
  needsReview: boolean;
  reviewApproved: boolean;
  validationErrors: { field: string; code: string; message: string }[];
  warnings: string[];
  productId: string | null;
  errorMessage: string | null;
  updatedAt: string;
}

export interface PaginationDTO {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function toBulkImportJobDTO(job: BulkImportJob): BulkImportJobDTO {
  return {
    id: job.id,
    adminId: job.adminId,
    fileName: job.fileName,
    fileType: job.fileType,
    fileSizeBytes: job.fileSizeBytes,
    selectedSheet: job.selectedSheet,
    availableSheets: Array.isArray(job.availableSheets)
      ? (job.availableSheets as string[])
      : null,
    availableColumns: Array.isArray(job.availableColumns)
      ? (job.availableColumns as string[])
      : [],
    columnMapping:
      job.columnMapping && typeof job.columnMapping === "object"
        ? (job.columnMapping as Record<string, string>)
        : null,
    status: job.status,
    duplicatePolicy: job.duplicatePolicy,
    updateInventoryOnDuplicate: job.updateInventoryOnDuplicate,
    totalRows: job.totalRows,
    validRows: job.validRows,
    invalidRows: job.invalidRows,
    duplicateRows: job.duplicateRows,
    successfulRows: job.successfulRows,
    failedRows: job.failedRows,
    skippedRows: job.skippedRows,
    extractionConfidence: job.extractionConfidence,
    requiresManualReview: job.requiresManualReview,
    errorMessage: job.errorMessage,
    startedAt: job.startedAt?.toISOString() ?? null,
    completedAt: job.completedAt?.toISOString() ?? null,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
  };
}

export function toBulkImportRowDTO(row: BulkImportRow): BulkImportRowDTO {
  return {
    id: row.id,
    jobId: row.jobId,
    rowNumber: row.rowNumber,
    rawData:
      row.rawData && typeof row.rawData === "object"
        ? (row.rawData as Record<string, unknown>)
        : {},
    mappedData:
      row.mappedData && typeof row.mappedData === "object"
        ? (row.mappedData as Record<string, unknown>)
        : null,
    sku: row.sku,
    status: row.status,
    needsReview: row.needsReview,
    reviewApproved: row.reviewApproved,
    validationErrors: Array.isArray(row.validationErrors)
      ? (row.validationErrors as { field: string; code: string; message: string }[])
      : [],
    warnings: Array.isArray(row.warnings) ? (row.warnings as string[]) : [],
    productId: row.productId,
    errorMessage: row.errorMessage,
    updatedAt: row.updatedAt.toISOString(),
  };
}
