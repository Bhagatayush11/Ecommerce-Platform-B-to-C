import { Prisma, PrismaClient } from "../../../generated/prisma";
import type {
  BulkImportAuditAction,
  BulkImportConfidence,
  BulkImportDuplicatePolicy,
  BulkImportFileType,
  BulkImportJobStatus,
  BulkImportRowStatus,
  ColumnMapping,
  ParsedProductRow,
} from "./bulk-import.types";
import type { HistoryQueryInput, PreviewQueryInput } from "./bulk-import.validation";

export class BulkImportRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createJob(data: {
    adminId: string;
    fileName: string;
    storedFilePath: string;
    fileType: BulkImportFileType;
    fileSizeBytes: number;
    selectedSheet?: string | null;
    availableSheets?: string[] | null;
    availableColumns: string[];
    columnMapping?: ColumnMapping | null;
    status: BulkImportJobStatus;
    totalRows: number;
    extractionConfidence?: BulkImportConfidence | null;
    requiresManualReview?: boolean;
    expiresAt: Date;
    rows: ParsedProductRow[];
  }) {
    return this.prisma.$transaction(async (tx) => {
      const job = await tx.bulkImportJob.create({
        data: {
          adminId: data.adminId,
          fileName: data.fileName,
          storedFilePath: data.storedFilePath,
          fileType: data.fileType,
          fileSizeBytes: data.fileSizeBytes,
          selectedSheet: data.selectedSheet ?? null,
          availableSheets: data.availableSheets
            ? (data.availableSheets as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          availableColumns: data.availableColumns as Prisma.InputJsonValue,
          columnMapping: data.columnMapping
            ? (data.columnMapping as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          status: data.status,
          totalRows: data.totalRows,
          extractionConfidence: data.extractionConfidence ?? null,
          requiresManualReview: data.requiresManualReview ?? false,
          expiresAt: data.expiresAt,
        },
      });

      if (data.rows.length > 0) {
        const CHUNK = 500;
        for (let i = 0; i < data.rows.length; i += CHUNK) {
          const slice = data.rows.slice(i, i + CHUNK);
          await tx.bulkImportRow.createMany({
            data: slice.map((row) => ({
              jobId: job.id,
              rowNumber: row.rowNumber,
              rawData: row.rawData as Prisma.InputJsonValue,
              status: "PENDING" as BulkImportRowStatus,
              needsReview: Boolean(row.needsReview),
              warnings: row.warnings
                ? (row.warnings as Prisma.InputJsonValue)
                : Prisma.JsonNull,
            })),
          });
        }
      }

      return job;
    });
  }

  findJobById(jobId: string) {
    return this.prisma.bulkImportJob.findUnique({ where: { id: jobId } });
  }

  findJobByIdempotencyKey(idempotencyKey: string) {
    return this.prisma.bulkImportJob.findUnique({
      where: { idempotencyKey },
    });
  }

  async replaceRowsForSheet(
    jobId: string,
    selectedSheet: string,
    availableColumns: string[],
    rows: ParsedProductRow[],
    suggestedMapping: ColumnMapping,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.bulkImportRow.deleteMany({ where: { jobId } });
      if (rows.length > 0) {
        const CHUNK = 500;
        for (let i = 0; i < rows.length; i += CHUNK) {
          const slice = rows.slice(i, i + CHUNK);
          await tx.bulkImportRow.createMany({
            data: slice.map((row) => ({
              jobId,
              rowNumber: row.rowNumber,
              rawData: row.rawData as Prisma.InputJsonValue,
              status: "PENDING",
              needsReview: Boolean(row.needsReview),
              warnings: row.warnings
                ? (row.warnings as Prisma.InputJsonValue)
                : Prisma.JsonNull,
            })),
          });
        }
      }
      return tx.bulkImportJob.update({
        where: { id: jobId },
        data: {
          selectedSheet,
          availableColumns: availableColumns as Prisma.InputJsonValue,
          columnMapping: suggestedMapping as Prisma.InputJsonValue,
          totalRows: rows.length,
          validRows: 0,
          invalidRows: 0,
          duplicateRows: 0,
          status: "PARSED",
        },
      });
    });
  }

  findAllRowsByJobId(jobId: string) {
    return this.prisma.bulkImportRow.findMany({
      where: { jobId },
      orderBy: { rowNumber: "asc" },
    });
  }

  async findRowsPaginated(jobId: string, query: PreviewQueryInput) {
    const where: Prisma.BulkImportRowWhereInput = { jobId };
    if (query.status) where.status = query.status;
    if (query.needsReview !== undefined) where.needsReview = query.needsReview;
    if (query.search) {
      where.sku = { contains: query.search };
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.bulkImportRow.findMany({
        where,
        orderBy: { rowNumber: "asc" },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.bulkImportRow.count({ where }),
    ]);

    return { data, total };
  }

  async updateRowsBulk(
    updates: {
      id: string;
      mappedData: Record<string, unknown>;
      sku: string | null;
      status: BulkImportRowStatus;
      validationErrors: { field: string; code: string; message: string }[];
      warnings: string[];
      reviewApproved?: boolean;
      errorMessage?: string | null;
    }[],
  ) {
    const CHUNK = 50;
    for (let i = 0; i < updates.length; i += CHUNK) {
      const slice = updates.slice(i, i + CHUNK);
      await this.prisma.$transaction(
        slice.map((u) =>
          this.prisma.bulkImportRow.update({
            where: { id: u.id },
            data: {
              mappedData: u.mappedData as Prisma.InputJsonValue,
              sku: u.sku,
              status: u.status,
              validationErrors: u.validationErrors as Prisma.InputJsonValue,
              warnings: u.warnings as Prisma.InputJsonValue,
              ...(u.reviewApproved !== undefined
                ? { reviewApproved: u.reviewApproved }
                : {}),
              ...(u.errorMessage !== undefined
                ? { errorMessage: u.errorMessage }
                : {}),
            },
          }),
        ),
      );
    }
  }

  updateRowResult(
    rowId: string,
    data: {
      status: BulkImportRowStatus;
      productId?: string | null;
      errorMessage?: string | null;
    },
  ) {
    return this.prisma.bulkImportRow.update({
      where: { id: rowId },
      data: {
        status: data.status,
        ...(data.productId !== undefined ? { productId: data.productId } : {}),
        ...(data.errorMessage !== undefined
          ? { errorMessage: data.errorMessage }
          : {}),
      },
    });
  }

  updateJob(
    jobId: string,
    data: Partial<{
      status: BulkImportJobStatus;
      duplicatePolicy: BulkImportDuplicatePolicy;
      updateInventoryOnDuplicate: boolean;
      columnMapping: ColumnMapping;
      idempotencyKey: string;
      totalRows: number;
      validRows: number;
      invalidRows: number;
      duplicateRows: number;
      successfulRows: number;
      failedRows: number;
      skippedRows: number;
      requiresManualReview: boolean;
      storedFilePath: string | null;
      errorMessage: string | null;
      startedAt: Date | null;
      completedAt: Date | null;
    }>,
  ) {
    return this.prisma.bulkImportJob.update({
      where: { id: jobId },
      data: {
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.duplicatePolicy !== undefined
          ? { duplicatePolicy: data.duplicatePolicy }
          : {}),
        ...(data.updateInventoryOnDuplicate !== undefined
          ? { updateInventoryOnDuplicate: data.updateInventoryOnDuplicate }
          : {}),
        ...(data.columnMapping !== undefined
          ? { columnMapping: data.columnMapping as Prisma.InputJsonValue }
          : {}),
        ...(data.idempotencyKey !== undefined
          ? { idempotencyKey: data.idempotencyKey }
          : {}),
        ...(data.totalRows !== undefined ? { totalRows: data.totalRows } : {}),
        ...(data.validRows !== undefined ? { validRows: data.validRows } : {}),
        ...(data.invalidRows !== undefined
          ? { invalidRows: data.invalidRows }
          : {}),
        ...(data.duplicateRows !== undefined
          ? { duplicateRows: data.duplicateRows }
          : {}),
        ...(data.successfulRows !== undefined
          ? { successfulRows: data.successfulRows }
          : {}),
        ...(data.failedRows !== undefined
          ? { failedRows: data.failedRows }
          : {}),
        ...(data.skippedRows !== undefined
          ? { skippedRows: data.skippedRows }
          : {}),
        ...(data.requiresManualReview !== undefined
          ? { requiresManualReview: data.requiresManualReview }
          : {}),
        ...(data.storedFilePath !== undefined
          ? { storedFilePath: data.storedFilePath }
          : {}),
        ...(data.errorMessage !== undefined
          ? { errorMessage: data.errorMessage }
          : {}),
        ...(data.startedAt !== undefined ? { startedAt: data.startedAt } : {}),
        ...(data.completedAt !== undefined
          ? { completedAt: data.completedAt }
          : {}),
      },
    });
  }

  async findHistory(query: HistoryQueryInput) {
    const where: Prisma.BulkImportJobWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.fileType) where.fileType = query.fileType;

    const [data, total] = await this.prisma.$transaction([
      this.prisma.bulkImportJob.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.bulkImportJob.count({ where }),
    ]);

    return { data, total };
  }

  async findAllCategories() {
    return this.prisma.category.findMany({
      select: { id: true, name: true, slug: true, isActive: true },
    });
  }

  async findExistingProductsBySkus(skus: string[]) {
    if (skus.length === 0) return [];
    return this.prisma.product.findMany({
      where: { sku: { in: skus } },
      select: { id: true, sku: true, name: true, price: true },
    });
  }

  async createExternalProductImages(
    productId: string,
    imageUrls: string[],
  ): Promise<void> {
    if (imageUrls.length === 0) return;
    const existingCount = await this.prisma.productImage.count({
      where: { productId },
    });
    const crypto = await import("crypto");
    for (let i = 0; i < imageUrls.length; i++) {
      const url = imageUrls[i].trim();
      const hash = crypto
        .createHash("sha256")
        .update(`${productId}:${url}`)
        .digest("hex")
        .slice(0, 24);
      const publicId = `external:${hash}`;
      const exists = await this.prisma.productImage.findUnique({
        where: { publicId },
        select: { id: true },
      });
      if (exists) continue;
      await this.prisma.productImage.create({
        data: {
          productId,
          imageUrl: url,
          publicId,
          isPrimary: existingCount === 0 && i === 0,
          position: existingCount + i,
          deletionPending: false,
        },
      });
    }
  }

  async createAuditLog(entry: {
    entityType: string;
    entityId: string;
    action: BulkImportAuditAction;
    actorId?: string;
    oldValue?: Record<string, unknown>;
    newValue?: Record<string, unknown>;
  }) {
    await this.prisma.bulkImportAuditLog.create({
      data: {
        entityType: entry.entityType,
        entityId: entry.entityId,
        action: entry.action,
        actorId: entry.actorId ?? null,
        oldValue: entry.oldValue
          ? (entry.oldValue as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        newValue: entry.newValue
          ? (entry.newValue as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });
  }

  /**
   * Atomically transitions a VALIDATED job to QUEUED to prevent concurrent duplicate confirmations.
   */
  async claimJobForProcessing(
    jobId: string,
    data: {
      duplicatePolicy: BulkImportDuplicatePolicy;
      updateInventoryOnDuplicate: boolean;
      idempotencyKey?: string;
    },
  ): Promise<boolean> {
    const result = await this.prisma.bulkImportJob.updateMany({
      where: {
        id: jobId,
        status: "VALIDATED",
      },
      data: {
        status: "QUEUED",
        duplicatePolicy: data.duplicatePolicy,
        updateInventoryOnDuplicate: data.updateInventoryOnDuplicate,
        ...(data.idempotencyKey ? { idempotencyKey: data.idempotencyKey } : {}),
      },
    });
    return result.count === 1;
  }
}
